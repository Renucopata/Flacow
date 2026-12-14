import { sql } from 'drizzle-orm';
import {
  bigint, boolean, date, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { ExerciseKind, Meal, Muscle, RoutineExercise, SetType } from '../../shared/schemas.ts';

const when = (name: string) => timestamp(name, { withTimezone: true });

// ---------------------------------------------------------------- Sign in (columns defined by Better Auth)

export const user = pgTable('user', {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  createdAt: when('created_at').notNull().defaultNow(),
  updatedAt: when('updated_at').notNull().defaultNow(),
});

const userId = () => text().notNull().references(() => user.id, { onDelete: 'cascade' });

export const session = pgTable('session', {
  id: text().primaryKey(),
  token: text().notNull().unique(),
  userId: userId(),
  expiresAt: when('expires_at').notNull(),
  ipAddress: text(),
  userAgent: text(),
  createdAt: when('created_at').notNull().defaultNow(),
  updatedAt: when('updated_at').notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);

export const account = pgTable('account', {
  id: text().primaryKey(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: userId(),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: when('access_token_expires_at'),
  refreshTokenExpiresAt: when('refresh_token_expires_at'),
  scope: text(),
  password: text(),
  createdAt: when('created_at').notNull().defaultNow(),
  updatedAt: when('updated_at').notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);

export const verification = pgTable('verification', {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: when('expires_at').notNull(),
  createdAt: when('created_at').notNull().defaultNow(),
  updatedAt: when('updated_at').notNull().defaultNow(),
}, (t) => [index().on(t.identifier)]);

export const rateLimit = pgTable('rate_limit', {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: 'number' }).notNull(),
});

// ---------------------------------------------------------------- The app

export const profile = pgTable('profile', {
  userId: userId().primaryKey(),
  name: text().notNull(),
  weightUnit: text().$type<'kg' | 'lb'>().notNull(),
  distanceUnit: text().$type<'km' | 'mi'>().notNull(),
  kcalTarget: integer(),
  proteinTarget: integer(),
  carbsTarget: integer(),
  fatTarget: integer(),
});

/** userId is null for the exercises that come with the app. */
export const exercise = pgTable('exercise', {
  id: text().primaryKey(),
  userId: text().references(() => user.id, { onDelete: 'cascade' }),
  name: text().notNull(),
  kind: text().$type<ExerciseKind>().notNull(),
  muscle: text().$type<Muscle>().notNull(),
  inMetres: boolean().notNull().default(false),
}, (t) => [index().on(t.userId)]);

export const routine = pgTable('routine', {
  id: text().primaryKey(),
  userId: userId(),
  name: text().notNull(),
  position: integer().notNull(),
  exercises: jsonb().$type<RoutineExercise[]>().notNull(),
}, (t) => [index().on(t.userId)]);

export const workout = pgTable('workout', {
  id: text().primaryKey(),
  userId: userId(),
  /** Not a foreign key: a workout may upload after its routine was deleted */
  routineId: text(),
  name: text().notNull(),
  note: text().notNull().default(''),
  startedAt: when('started_at').notNull(),
  finishedAt: when('finished_at').notNull(),
}, (t) => [index().on(t.userId, t.finishedAt, t.id)]);

export const workoutExercise = pgTable('workout_exercise', {
  id: text().primaryKey().default(sql`gen_random_uuid()`),
  workoutId: text().notNull().references(() => workout.id, { onDelete: 'cascade' }),
  // userId and finishedAt repeat the workout's, so "last time" is one index lookup however long the history gets
  userId: userId(),
  finishedAt: when('finished_at').notNull(),
  exerciseId: text().notNull().references(() => exercise.id, { onDelete: 'cascade' }),
  position: integer().notNull(),
  note: text().notNull().default(''),
}, (t) => [index().on(t.workoutId), index().on(t.userId, t.exerciseId, t.finishedAt.desc().nullsFirst())]);

export const workoutSet = pgTable('workout_set', {
  workoutExerciseId: text().notNull().references(() => workoutExercise.id, { onDelete: 'cascade' }),
  position: integer().notNull(),
  type: text().$type<SetType>().notNull(),
  weightKg: doublePrecision(),
  reps: integer(),
  distanceM: doublePrecision(),
  durationS: integer(),
  effort: doublePrecision(),
  note: text().notNull().default(''),
}, (t) => [uniqueIndex().on(t.workoutExerciseId, t.position)]);

const nutrition = {
  kcal: doublePrecision().notNull(),
  protein: doublePrecision().notNull(),
  carbs: doublePrecision().notNull(),
  fat: doublePrecision().notNull(),
};

/** Nutrition per 100 g. userId is null for the foods that come with the app. */
export const food = pgTable('food', {
  id: text().primaryKey(),
  userId: text().references(() => user.id, { onDelete: 'cascade' }),
  name: text().notNull(),
  ...nutrition,
  servingName: text(),
  servingGrams: doublePrecision(),
}, (t) => [index().on(t.userId)]);

export const foodEntry = pgTable('food_entry', {
  id: text().primaryKey(),
  userId: userId(),
  day: date({ mode: 'string' }).notNull(),
  meal: text().$type<Meal>().notNull(),
  foodId: text().references(() => food.id, { onDelete: 'set null' }),
  name: text().notNull(),
  grams: doublePrecision(),
  ...nutrition,
  createdAt: when('created_at').notNull().defaultNow(),
}, (t) => [index().on(t.userId, t.day), index().on(t.userId, t.createdAt)]);
