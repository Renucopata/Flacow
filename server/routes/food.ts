import { and, asc, desc, eq, gte, isNull, or } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { foodEntrySchema, foodInputSchema, type FoodEntry } from '../../shared/schemas.ts';
import type { Db } from '../db/client.ts';
import { food, foodEntry } from '../db/schema.ts';
import { body, HttpError, type Env } from '../http.ts';

const entryColumns = {
  id: foodEntry.id, day: foodEntry.day, meal: foodEntry.meal, foodId: foodEntry.foodId, name: foodEntry.name,
  grams: foodEntry.grams, kcal: foodEntry.kcal, protein: foodEntry.protein, carbs: foodEntry.carbs, fat: foodEntry.fat,
};

export function foodRoutes(db: Db) {
  const app = new Hono<Env>();

  app.put('/foods/:id', async (c) => {
    const input = await body(c, foodInputSchema);
    const { id: _, ...fields } = input;
    const saved = await db.insert(food).values({ ...input, userId: c.var.userId })
      .onConflictDoUpdate({ target: food.id, set: fields, setWhere: eq(food.userId, c.var.userId) })
      .returning({ id: food.id });
    if (!saved.length) throw new HttpError(404, 'No encontrado');
    return c.json({ ok: true });
  });

  app.delete('/foods/:id', async (c) => {
    await db.delete(food).where(and(eq(food.id, c.req.param('id')), eq(food.userId, c.var.userId)));
    return c.json({ ok: true });
  });

  app.get('/food-log', async (c) => {
    const day = z.iso.date().safeParse(c.req.query('day'));
    if (!day.success) throw new HttpError(400, 'Indica un día como 2026-01-31');
    const entries: FoodEntry[] = await db.select(entryColumns).from(foodEntry)
      .where(and(eq(foodEntry.userId, c.var.userId), eq(foodEntry.day, day.data))).orderBy(asc(foodEntry.createdAt));
    return c.json(entries);
  });

  /** What this user ate lately, each food once with its latest amount. */
  app.get('/food-log/recent', async (c) => {
    const since = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const rows = await db.select(entryColumns).from(foodEntry)
      .where(and(eq(foodEntry.userId, c.var.userId), gte(foodEntry.createdAt, since)))
      .orderBy(desc(foodEntry.createdAt)).limit(300);
    const seen = new Map<string, FoodEntry>();
    for (const row of rows) {
      const key = row.foodId ?? `name:${row.name.toLowerCase()}`;
      if (!seen.has(key)) seen.set(key, row);
    }
    return c.json([...seen.values()].slice(0, 30));
  });

  app.put('/food-log/:id', async (c) => {
    const input = await body(c, foodEntrySchema);
    if (input.foodId) {
      const [visible] = await db.select({ id: food.id }).from(food)
        .where(and(eq(food.id, input.foodId), or(isNull(food.userId), eq(food.userId, c.var.userId))));
      // The food may have been deleted since. The entry carries its own nutrition, so it still stands.
      if (!visible) input.foodId = null;
    }
    const { id: _, ...fields } = input;
    const saved = await db.insert(foodEntry).values({ ...input, userId: c.var.userId })
      .onConflictDoUpdate({ target: foodEntry.id, set: fields, setWhere: eq(foodEntry.userId, c.var.userId) })
      .returning({ id: foodEntry.id });
    if (!saved.length) throw new HttpError(404, 'No encontrado');
    return c.json({ ok: true });
  });

  app.delete('/food-log/:id', async (c) => {
    await db.delete(foodEntry).where(and(eq(foodEntry.id, c.req.param('id')), eq(foodEntry.userId, c.var.userId)));
    return c.json({ ok: true });
  });

  return app;
}
