import { asc, eq, isNull, or } from 'drizzle-orm';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import { profileSchema, type Library, type Me } from '../shared/schemas.ts';
import { createAuth } from './auth.ts';
import type { Config } from './config.ts';
import type { Db } from './db/client.ts';
import { exercise, food, profile, user } from './db/schema.ts';
import { body, HttpError, type Env } from './http.ts';
import { devCodes, type SendCode } from './mail.ts';
import { foodRoutes } from './routes/food.ts';
import { trainingRoutes } from './routes/training.ts';

export function createApp(db: Db, config: Config, sendCode: SendCode) {
  const { auth, handle } = createAuth(db, config, sendCode);
  const app = new Hono<Env>();

  app.use(secureHeaders());
  app.use('/api/*', bodyLimit({ maxSize: 1024 * 1024 }));
  app.use('/api/*', async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-store');
  });

  app.get('/api/health', (c) => c.json({ ok: true }));
  app.on(['GET', 'POST'], '/api/auth/*', (c) => handle(c.req.raw));
  if (config.dev) {
    app.get('/api/dev/code', (c) => c.json({ code: devCodes.get((c.req.query('email') ?? '').toLowerCase()) ?? null }));
  }

  // Everything below needs a signed-in user
  app.use('/api/*', async (c, next) => {
    const found = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!found) throw new HttpError(401, 'Primero inicia sesión');
    c.set('userId', found.user.id);
    c.set('email', found.user.email);
    await next();
  });

  app.get('/api/me', async (c) => {
    const [row] = await db.select().from(profile).where(eq(profile.userId, c.var.userId));
    let me: Me = { userId: c.var.userId, email: c.var.email, profile: null };
    if (row) {
      const { userId: _, ...fields } = row;
      me = { ...me, profile: fields };
    }
    return c.json(me);
  });

  app.put('/api/profile', async (c) => {
    const input = await body(c, profileSchema);
    await db.insert(profile).values({ userId: c.var.userId, ...input })
      .onConflictDoUpdate({ target: profile.userId, set: input });
    return c.json({ ok: true });
  });

  /** Deletes the account and, through the foreign keys, everything that belongs to it. */
  app.delete('/api/me', async (c) => {
    await db.delete(user).where(eq(user.id, c.var.userId));
    return c.json({ ok: true });
  });

  app.get('/api/library', async (c) => {
    const [exercises, foods] = await Promise.all([
      db.select().from(exercise).where(or(isNull(exercise.userId), eq(exercise.userId, c.var.userId))).orderBy(asc(exercise.name)),
      db.select().from(food).where(or(isNull(food.userId), eq(food.userId, c.var.userId))).orderBy(asc(food.name)),
    ]);
    const library: Library = {
      exercises: exercises.map(({ userId, ...e }) => ({ ...e, custom: userId !== null })),
      foods: foods.map(({ userId, ...f }) => ({ ...f, custom: userId !== null })),
    };
    return c.json(library);
  });

  app.route('/api', trainingRoutes(db));
  app.route('/api', foodRoutes(db));
  app.all('/api/*', () => { throw new HttpError(404, 'No encontrado'); });

  app.onError((error, c) => {
    if (error instanceof HttpError) return c.json({ error: error.message }, error.status);
    console.error(error);
    return c.json({ error: 'Algo falló de nuestro lado. Inténtalo de nuevo.' }, 500);
  });

  return app;
}
