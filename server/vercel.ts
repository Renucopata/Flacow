import { getRequestListener } from '@hono/node-server';
import { attachDatabasePool } from '@vercel/functions';
import { createApp } from './app.ts';
import { withClientIp } from './client-ip.ts';
import { loadConfig } from './config.ts';
import { openPostgres } from './db/client.ts';
import { createSendCode } from './mail.ts';

// The same server as index.ts, as a Vercel function. scripts/build-vercel.ts prepares the database and bundles this.
const config = loadConfig();
const { db, pool } = openPostgres(config.databaseUrl!);
attachDatabasePool(pool);

export default getRequestListener(withClientIp(createApp(db, config, createSendCode(config)).fetch, config.trustProxy));
