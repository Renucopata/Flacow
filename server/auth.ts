import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { emailOTP } from 'better-auth/plugins';
import { and, like, lte, sql } from 'drizzle-orm';
import { brand } from '../brand/brand.ts';
import { CLIENT_IP_HEADER } from './client-ip.ts';
import type { Config } from './config.ts';
import type { Db } from './db/client.ts';
import * as schema from './db/schema.ts';
import { HttpError } from './http.ts';
import type { SendCode } from './mail.ts';

const DAY = 60 * 60 * 24;

export function createAuth(db: Db, config: Config, sendCode: SendCode) {
  const allowCode = perEmailLimit(db, 5, 15 * 60_000);
  // Better Auth only logs a failed send and answers "sent" anyway. Keep the reason, so the person waiting for a code hears it.
  const unsent = new Map<string, HttpError>();

  const auth = betterAuth({
    appName: brand.name,
    baseURL: config.appUrl,
    secret: config.authSecret,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    // One app can have several addresses (own domain, vercel.app). A page may only sign in to the address it was loaded from.
    trustedOrigins: (request) => {
      const origin = request?.headers.get('origin');
      if (!origin) return [];
      // In development a phone opens the app through the computer's network address, and Vite hides it
      return config.dev || origin === `https://${request?.headers.get('host')}` ? [origin] : [];
    },
    session: { expiresIn: 180 * DAY, updateAge: DAY },
    rateLimit: {
      enabled: !config.dev,
      storage: 'database',
      // Generous, because everyone on a gym's wifi shares one address. Guessing is stopped by allowedAttempts below.
      customRules: {
        '/email-otp/send-verification-otp': { window: 60, max: 20 },
        '/sign-in/email-otp': { window: 60, max: 40 },
      },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
      // Said out loud, because Better Auth turns the check off by itself when it thinks it runs inside a test
      disableOriginCheck: false,
    },
    telemetry: { enabled: false },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 10 * 60,
        allowedAttempts: 5,
        storeOTP: 'hashed',
        async sendVerificationOTP({ email, otp }) {
          if (!config.dev && !(await allowCode(email))) {
            unsent.set(email, new HttpError(429, 'Pediste demasiados códigos. Espera unos minutos e inténtalo de nuevo.'));
            return;
          }
          try {
            await sendCode(email, otp);
          } catch (error) {
            console.error('Could not send a sign-in code', error);
            unsent.set(email, new HttpError(502, 'No pudimos enviar el correo. Inténtalo de nuevo en un momento.'));
          }
        },
      }),
    ],
  });

  async function handle(request: Request): Promise<Response> {
    if (!request.url.endsWith('/email-otp/send-verification-otp')) return auth.handler(request);
    const { email } = (await request.clone().json().catch(() => ({}))) as { email?: unknown };
    const response = await auth.handler(request);
    const key = String(email).toLowerCase();
    const reason = unsent.get(key);
    unsent.delete(key);
    if (reason) throw reason;
    return response;
  }

  return { auth, handle };
}

/** Stops anyone from flooding somebody else's inbox with codes. Counted in the database, so every server sees the same count. */
export function perEmailLimit(db: Db, max: number, windowMs: number, now = Date.now) {
  const { rateLimit } = schema;
  return async (email: string): Promise<boolean> => {
    await db.delete(rateLimit).where(and(like(rateLimit.key, 'code:%'), lte(rateLimit.lastRequest, now() - windowMs)));
    const [row] = await db.insert(rateLimit)
      .values({ id: crypto.randomUUID(), key: `code:${email}`, count: 1, lastRequest: now() })
      .onConflictDoUpdate({ target: rateLimit.key, set: { count: sql`${rateLimit.count} + 1` } })
      .returning({ count: rateLimit.count });
    return row!.count <= max;
  };
}
