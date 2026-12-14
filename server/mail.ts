import nodemailer from 'nodemailer';
import { brand } from '../brand/brand.ts';
import type { Config } from './config.ts';

export type SendCode = (email: string, code: string) => Promise<void>;

/** Last code per email, so the sign-in screen can show it during development. Only filled when there is no SMTP server. */
export const devCodes = new Map<string, string>();

export function createSendCode(config: Config): SendCode {
  if (!config.smtpUrl) {
    if (!config.dev) throw new Error('SMTP_URL is required outside development');
    return async (email, code) => {
      devCodes.set(email, code);
      console.log(`Sign-in code for ${email}: ${code}`);
    };
  }

  const transport = nodemailer.createTransport(config.smtpUrl);
  const { colors } = brand;
  return async (email, code) => {
    await transport.sendMail({
      from: config.mailFrom,
      to: email,
      subject: `${code} is your ${brand.name} code`,
      text: `Your ${brand.name} sign-in code is ${code}\n\nIt works for 10 minutes. If you did not ask for it, ignore this email.`,
      html: `<div style="font-family:system-ui,sans-serif;color:${colors.ink};max-width:420px;margin:0 auto;padding:24px">
        <p style="font-size:16px;margin:0 0 16px">Your ${brand.name} sign-in code:</p>
        <p style="font-size:36px;font-weight:800;letter-spacing:6px;background:${colors.primary};color:${colors.onPrimary};border-radius:16px;padding:20px;text-align:center;margin:0 0 16px">${code}</p>
        <p style="font-size:14px;color:${colors.inkSoft};margin:0">It works for 10 minutes. If you did not ask for it, ignore this email.</p>
      </div>`,
    });
  };
}
