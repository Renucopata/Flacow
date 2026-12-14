import { mkdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { options, type Db } from './client.ts';
import { migrations, seed } from './setup.ts';

/** Postgres running inside this process, for development and tests. Leave out the folder to keep it in memory. */
export async function openEmbedded(folder?: string): Promise<Db> {
  if (folder) mkdirSync(folder, { recursive: true });
  const db = drizzle({ client: new PGlite(folder), ...options });
  await migrate(db, migrations);
  await seed(db);
  return db;
}
