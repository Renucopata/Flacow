import { existsSync, readFileSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import { CLIENT_IP_HEADER } from './auth.ts';
import { loadConfig } from './config.ts';
import { openEmbedded, openPostgres } from './db/client.ts';
import { createSendCode } from './mail.ts';

const config = loadConfig();
const db = config.databaseUrl ? await openPostgres(config.databaseUrl) : await openEmbedded('.data/postgres');
const app = createApp(db, config, createSendCode(config));

// The built app, when there is one. During development Vite serves it instead.
if (existsSync('dist/index.html')) {
  const page = readFileSync('dist/index.html', 'utf8');
  app.use('/assets/*', async (c, next) => {
    await next();
    if (c.res.ok) c.header('Cache-Control', 'public, max-age=31536000, immutable');
  });
  app.get('*', serveStatic({ root: 'dist', index: 'none' }));
  app.get('*', (c) => {
    // A missing file is a 404, anything else is a screen of the app
    if (/\.\w+$/.test(c.req.path)) return c.notFound();
    c.header('Cache-Control', 'no-cache');
    return c.html(page);
  });
}

serve({
  port: config.port,
  fetch(request, env) {
    const headers = new Headers(request.headers);
    const forwarded = config.trustProxy ? headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() : undefined;
    const direct = 'incoming' in env ? env.incoming.socket.remoteAddress : undefined;
    headers.set(CLIENT_IP_HEADER, forwarded || direct || 'unknown');
    return app.fetch(new Request(request, { headers }), env);
  },
}, () => console.log(`Server ready on port ${config.port}${config.databaseUrl ? '' : ' (embedded database in .data)'}`));
