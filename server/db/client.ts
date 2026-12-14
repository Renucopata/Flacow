import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import { migrate as migratePostgres } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import * as schema from './schema.ts';
import { exercises } from './seed/exercises.ts';
import { foods } from './seed/foods.ts';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const options = { schema, casing: 'snake_case' } as const;
const migrations = { migrationsFolder: fileURLToPath(new URL('./migrations', import.meta.url)) };

/** Real Postgres. Several servers can start at once: the lock lets one of them migrate while the rest wait. */
export async function openPostgres(url: string): Promise<Db> {
  const single = postgres(url, { max: 1, onnotice: () => {} });
  await single`select pg_advisory_lock(727001)`;
  const setup = drizzlePostgres({ client: single, ...options });
  await migratePostgres(setup, migrations);
  await seed(setup);
  await single.end();
  return drizzlePostgres({ client: postgres(url), ...options });
}

/** Postgres running inside this process, for development and tests. Leave out the folder to keep it in memory. */
export async function openEmbedded(folder?: string): Promise<Db> {
  if (folder) mkdirSync(folder, { recursive: true });
  const db = drizzlePglite({ client: new PGlite(folder), ...options });
  await migratePglite(db, migrations);
  await seed(db);
  return db;
}

/** Keeps the built-in exercises and foods in step with the files in ./seed. */
async function seed(db: Db) {
  await db.insert(schema.exercise).values(exercises).onConflictDoUpdate({
    target: schema.exercise.id,
    set: {
      name: sql`excluded.name`, muscle: sql`excluded.muscle`, kind: sql`excluded.kind`, inMetres: sql`excluded.in_metres`,
    },
  });
  await db.insert(schema.food).values(foods).onConflictDoUpdate({
    target: schema.food.id,
    set: {
      name: sql`excluded.name`, kcal: sql`excluded.kcal`, protein: sql`excluded.protein`, carbs: sql`excluded.carbs`,
      fat: sql`excluded.fat`, servingName: sql`excluded.serving_name`, servingGrams: sql`excluded.serving_grams`,
    },
  });
}
