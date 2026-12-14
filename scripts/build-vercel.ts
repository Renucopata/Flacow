import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { loadConfig } from '../server/config.ts';
import { setupPostgres } from '../server/db/setup.ts';

// Runs after `vite build`. Writes the app in the layout Vercel deploys as is:
// https://vercel.com/docs/build-output-api

const out = '.vercel/output';
const api = `${out}/functions/api.func`;
const write = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value, null, 2));

// Fail here, with a clear message, rather than on the first visit
if (process.env.VERCEL) {
  const { databaseUrl } = loadConfig();
  // Previews share the production database unless they get their own, so only production changes it
  if (process.env.VERCEL_ENV === 'production') {
    // Neon's pooled address cannot hold the lock that setup needs. The direct one is the same without "-pooler".
    await setupPostgres(process.env.DATABASE_URL_UNPOOLED || databaseUrl!.replace('-pooler.', '.'));
    console.log('Database ready');
  }
}

rmSync(out, { recursive: true, force: true });
mkdirSync(api, { recursive: true });
cpSync('dist', `${out}/static`, { recursive: true });

await build({
  entryPoints: ['server/vercel.ts'],
  outfile: `${api}/index.mjs`,
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  sourcemap: 'linked',
  external: ['pg-native'],
  // Some packages still use require()
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
write(`${api}/.vc-config.json`, {
  runtime: 'nodejs24.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddSourcemapSupport: true,
  maxDuration: 30,
  // São Paulo. Keep it next to the database.
  regions: ['gru1'],
});

write(`${out}/config.json`, {
  version: 3,
  routes: [
    {
      src: '^/.*$',
      headers: {
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'SAMEORIGIN',
        'referrer-policy': 'no-referrer',
      },
      continue: true,
    },
    { src: '^/assets/.*$', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '^/api(?:/.*)?$', dest: '/api' },
    { handle: 'filesystem' },
    // A missing file is a 404, anything else is a screen of the app
    { src: '^/.*\\.\\w+$', status: 404, headers: { 'cache-control': 'no-store' } },
    { src: '^/.*$', dest: '/index.html' },
  ],
});
console.log(`Ready in ${out}`);
