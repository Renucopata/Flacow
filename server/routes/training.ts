import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import {
  exerciseInputSchema, routineSchema, workoutSchema,
  type ExerciseHistory, type LastSets, type Workout, type WorkoutPage, type WorkoutSet,
} from '../../shared/schemas.ts';
import type { Db } from '../db/client.ts';
import { exercise, routine, workout, workoutExercise, workoutSet } from '../db/schema.ts';
import { body, HttpError, type Env } from '../http.ts';

const PAGE = 20;

export function trainingRoutes(db: Db) {
  const app = new Hono<Env>();

  /** Every exercise must be a built-in one or belong to this user. */
  async function checkExercises(userId: string, ids: string[]) {
    const wanted = [...new Set(ids)];
    const found = await db.select({ id: exercise.id }).from(exercise)
      .where(and(inArray(exercise.id, wanted), or(isNull(exercise.userId), eq(exercise.userId, userId))));
    if (found.length !== wanted.length) throw new HttpError(400, 'Ejercicio desconocido');
  }

  app.put('/exercises/:id', async (c) => {
    const input = await body(c, exerciseInputSchema);
    const { id: _, ...fields } = input;
    const saved = await db.insert(exercise).values({ ...input, userId: c.var.userId })
      .onConflictDoUpdate({ target: exercise.id, set: fields, setWhere: eq(exercise.userId, c.var.userId) })
      .returning({ id: exercise.id });
    if (!saved.length) throw new HttpError(404, 'No encontrado');
    return c.json({ ok: true });
  });

  app.get('/exercises/:id/history', async (c) => {
    const rows = await db.select({
      id: workoutExercise.id, workoutId: workout.id, workoutName: workout.name, finishedAt: workout.finishedAt,
    }).from(workoutExercise).innerJoin(workout, eq(workout.id, workoutExercise.workoutId))
      .where(and(eq(workoutExercise.userId, c.var.userId), eq(workoutExercise.exerciseId, c.req.param('id'))))
      .orderBy(desc(workoutExercise.finishedAt)).limit(60);
    const sets = await setsFor(rows.map((r) => r.id));
    const history: ExerciseHistory = rows.map((r) => ({
      workoutId: r.workoutId, workoutName: r.workoutName, finishedAt: r.finishedAt.toISOString(), sets: sets.get(r.id) ?? [],
    }));
    return c.json(history);
  });

  app.get('/last-sets', async (c) => {
    const rows = await db.selectDistinctOn([workoutExercise.exerciseId], {
      id: workoutExercise.id, exerciseId: workoutExercise.exerciseId,
      workoutId: workoutExercise.workoutId, finishedAt: workoutExercise.finishedAt,
    }).from(workoutExercise).where(eq(workoutExercise.userId, c.var.userId))
      .orderBy(workoutExercise.exerciseId, desc(workoutExercise.finishedAt), asc(workoutExercise.position));
    const sets = await setsFor(rows.map((r) => r.id));
    const last: LastSets = {};
    for (const r of rows) {
      last[r.exerciseId] = { workoutId: r.workoutId, finishedAt: r.finishedAt.toISOString(), sets: sets.get(r.id) ?? [] };
    }
    return c.json(last);
  });

  app.get('/routines', async (c) =>
    c.json(await db.select({ id: routine.id, name: routine.name, position: routine.position, exercises: routine.exercises })
      .from(routine).where(eq(routine.userId, c.var.userId)).orderBy(asc(routine.position), asc(routine.name))));

  app.put('/routines/:id', async (c) => {
    const input = await body(c, routineSchema);
    await checkExercises(c.var.userId, input.exercises.map((e) => e.exerciseId));
    const { id: _, ...fields } = input;
    const saved = await db.insert(routine).values({ ...input, userId: c.var.userId })
      .onConflictDoUpdate({ target: routine.id, set: fields, setWhere: eq(routine.userId, c.var.userId) })
      .returning({ id: routine.id });
    if (!saved.length) throw new HttpError(404, 'No encontrado');
    return c.json({ ok: true });
  });

  app.delete('/routines/:id', async (c) => {
    await db.delete(routine).where(and(eq(routine.id, c.req.param('id')), eq(routine.userId, c.var.userId)));
    return c.json({ ok: true });
  });

  /** Newest first. The cursor is the last workout's finish time and id, so paging stays fast at any depth. */
  app.get('/workouts', async (c) => {
    const [at, afterId] = (c.req.query('cursor') ?? '').split('_');
    const before = at && afterId && !Number.isNaN(Date.parse(at))
      ? sql`(${workout.finishedAt}, ${workout.id}) < (${new Date(at).toISOString()}::timestamptz, ${afterId})`
      : undefined;
    const rows = await db.select().from(workout).where(and(eq(workout.userId, c.var.userId), before))
      .orderBy(desc(workout.finishedAt), desc(workout.id)).limit(PAGE + 1);
    const page = rows.slice(0, PAGE);
    const last = page.at(-1);
    const result: WorkoutPage = {
      workouts: await withExercises(page),
      nextCursor: rows.length > PAGE && last ? `${last.finishedAt.toISOString()}_${last.id}` : null,
    };
    return c.json(result);
  });

  app.get('/workouts/:id', async (c) => {
    const rows = await db.select().from(workout)
      .where(and(eq(workout.id, c.req.param('id')), eq(workout.userId, c.var.userId)));
    const [found] = await withExercises(rows);
    if (!found) throw new HttpError(404, 'No encontrado');
    return c.json(found);
  });

  /** Sending the same workout twice leaves one copy, so the phone can retry freely on bad signal. */
  app.put('/workouts/:id', async (c) => {
    const input = await body(c, workoutSchema);
    const userId = c.var.userId;
    await checkExercises(userId, input.exercises.map((e) => e.exerciseId));
    const finishedAt = new Date(input.finishedAt);
    const fields = {
      routineId: input.routineId, name: input.name, note: input.note, startedAt: new Date(input.startedAt), finishedAt,
    };

    await db.transaction(async (tx) => {
      const saved = await tx.insert(workout).values({ id: input.id, userId, ...fields })
        .onConflictDoUpdate({ target: workout.id, set: fields, setWhere: eq(workout.userId, userId) })
        .returning({ id: workout.id });
      if (!saved.length) throw new HttpError(404, 'No encontrado');

      await tx.delete(workoutExercise).where(eq(workoutExercise.workoutId, input.id));
      const rows = input.exercises.map((e, position) => ({
        id: crypto.randomUUID(), workoutId: input.id, userId, finishedAt, exerciseId: e.exerciseId, position, note: e.note,
      }));
      await tx.insert(workoutExercise).values(rows);
      await tx.insert(workoutSet).values(
        input.exercises.flatMap((e, i) => e.sets.map((s, position) => ({ ...s, position, workoutExerciseId: rows[i]!.id }))),
      );
    });
    return c.json({ ok: true });
  });

  app.delete('/workouts/:id', async (c) => {
    await db.delete(workout).where(and(eq(workout.id, c.req.param('id')), eq(workout.userId, c.var.userId)));
    return c.json({ ok: true });
  });

  async function setsFor(workoutExerciseIds: string[]): Promise<Map<string, WorkoutSet[]>> {
    const grouped = new Map<string, WorkoutSet[]>();
    if (!workoutExerciseIds.length) return grouped;
    const rows = await db.select().from(workoutSet)
      .where(inArray(workoutSet.workoutExerciseId, workoutExerciseIds)).orderBy(asc(workoutSet.position));
    for (const { workoutExerciseId, position: _, ...set } of rows) {
      const list = grouped.get(workoutExerciseId);
      if (list) list.push(set);
      else grouped.set(workoutExerciseId, [set]);
    }
    return grouped;
  }

  async function withExercises(rows: (typeof workout.$inferSelect)[]): Promise<Workout[]> {
    if (!rows.length) return [];
    const exercises = await db.select().from(workoutExercise)
      .where(inArray(workoutExercise.workoutId, rows.map((r) => r.id))).orderBy(asc(workoutExercise.position));
    const sets = await setsFor(exercises.map((e) => e.id));
    return rows.map((r) => ({
      id: r.id, routineId: r.routineId, name: r.name, note: r.note,
      startedAt: r.startedAt.toISOString(), finishedAt: r.finishedAt.toISOString(),
      exercises: exercises.filter((e) => e.workoutId === r.id)
        .map((e) => ({ exerciseId: e.exerciseId, note: e.note, sets: sets.get(e.id) ?? [] })),
    }));
  }

  return app;
}
