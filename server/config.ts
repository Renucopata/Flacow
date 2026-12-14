/** Development is opt-in (`--dev`), so forgetting a flag can never expose sign-in codes in production. */
const dev = process.argv.includes('--dev');

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name}. On Vercel, add it in Settings > Environment Variables and redeploy. Elsewhere, copy .env.example to .env and fill it in, or run "npm run dev" to try the app locally.`);
    process.exit(1);
  }
  return value;
}

export type Config = {
  dev: boolean;
  port: number;
  appUrl: string;
  authSecret: string;
  databaseUrl: string | undefined;
  smtpUrl: string | undefined;
  mailFrom: string;
  trustProxy: boolean;
};

export function loadConfig(): Config {
  // Vercel knows its own address and always sits in front of the app
  const vercelUrl = process.env.VERCEL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const port = Number(process.env.PORT || 3000);
  const config: Config = {
    dev,
    port,
    appUrl: dev ? `http://localhost:${port}` : process.env.APP_URL || vercelUrl || required('APP_URL'),
    authSecret: dev ? 'development-only-secret-development-only' : required('AUTH_SECRET'),
    databaseUrl: dev ? process.env.DATABASE_URL : required('DATABASE_URL'),
    smtpUrl: dev ? process.env.SMTP_URL : required('SMTP_URL'),
    mailFrom: dev ? process.env.MAIL_FROM || 'dev@localhost' : required('MAIL_FROM'),
    trustProxy: Boolean(process.env.VERCEL) || process.env.TRUST_PROXY === '1',
  };
  if (!dev && config.authSecret.length < 32) {
    console.error('AUTH_SECRET must be at least 32 characters.');
    process.exit(1);
  }
  return config;
}
