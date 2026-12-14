import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import { options, type Db } from './client.ts';
import * as schema from './schema.ts';
import { exercises } from './seed/exercises.ts';
import { foods } from './seed/foods.ts';

export const migrations = { migrationsFolder: fileURLToPath(new URL('./migrations', import.meta.url)) };

/**
 * Brings the database up to date. Several servers can start at once: the lock lets one of them work while the rest wait.
 * The lock needs a direct connection, not one that goes through a transaction pooler.
 */
export async function setupPostgres(url: string): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('select pg_advisory_lock(727001)');
    const db = drizzle({ client, ...options });
    await migrate(db, migrations);
    await seed(db);
  } finally {
    await client.end();
  }
}

/** Keeps the built-in exercises and foods in step with the files in ./seed. */
export async function seed(db: Db) {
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
