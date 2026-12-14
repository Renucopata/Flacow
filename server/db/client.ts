import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const options = { schema, casing: 'snake_case' } as const;

/** Connects to a database that ./setup.ts has already prepared. */
export function openPostgres(url: string): { db: Db; pool: Pool } {
  const pool = new Pool({ connectionString: url });
  // A dropped idle connection is replaced on the next query. Without a listener it would stop the server.
  pool.on('error', (error) => console.error('Lost a database connection', error.message));
  return { db: drizzle({ client: pool, ...options }), pool };
}
