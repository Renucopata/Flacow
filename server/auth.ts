import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { emailOTP } from 'better-auth/plugins';
import { brand } from '../brand/brand.ts';
import type { Config } from './config.ts';
import type { Db } from './db/client.ts';
import * as schema from './db/schema.ts';
import { HttpError } from './http.ts';
import type { SendCode } from './mail.ts';

const DAY = 60 * 60 * 24;

/** Set by the server from the real connection, never taken from the client. */
export const CLIENT_IP_HEADER = 'x-app-client-ip';

export function createAuth(db: Db, config: Config, sendCode: SendCode) {
  const allowCode = perEmailLimit(5, 15 * 60_000);
  // Better Auth only logs a failed send and answers "sent" anyway. Keep the reason, so the person waiting for a code hears it.
  const unsent = new Map<string, HttpError>();

  const auth = betterAuth({
    appName: brand.name,
    baseURL: config.appUrl,
    secret: config.authSecret,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    // In development a phone opens the app through the computer's network address, which changes
    trustedOrigins: config.dev ? (request) => [request?.headers.get('origin') ?? ''].filter(Boolean) : [],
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
    advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
    telemetry: { enabled: false },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 10 * 60,
        allowedAttempts: 5,
        storeOTP: 'hashed',
        async sendVerificationOTP({ email, otp }) {
          if (!config.dev && !allowCode(email)) {
            unsent.set(email, new HttpError(429, 'Too many codes sent. Wait a few minutes and try again.'));
            return;
          }
          try {
            await sendCode(email, otp);
          } catch (error) {
            console.error('Could not send a sign-in code', error);
            unsent.set(email, new HttpError(502, "We couldn't send the email. Try again in a moment."));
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

/** Stops anyone from flooding somebody else's inbox with codes. Counted per server process. */
export function perEmailLimit(max: number, windowMs: number, now = Date.now) {
  const sent = new Map<string, number[]>();
  return (email: string): boolean => {
    const since = now() - windowMs;
    if (sent.size > 10_000) {
      for (const [key, times] of sent) if (times.every((t) => t <= since)) sent.delete(key);
    }
    const recent = (sent.get(email) ?? []).filter((t) => t > since);
    const allowed = recent.length < max;
    if (allowed) recent.push(now());
    sent.set(email, recent);
    return allowed;
  };
}
