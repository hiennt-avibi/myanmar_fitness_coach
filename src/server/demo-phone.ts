import { createHash } from 'node:crypto';
import { z } from 'zod';

// Owner-authorized POC identity only. These are NOT verified subscriber identities.
export const demoPhoneBody = z.object({ phone: z.string().trim().min(7).max(32), otp: z.string().regex(/^\d{6}$/).optional() }).strict();
const otpPhones = new Set(['0989403965', '0963948901']);
/** Owner test administrators, available only while demo phone authentication is enabled. */
export function isPhoneAdmin(email?: string | null) {
  return demoPhoneEnabled() && [...otpPhones].some(phone => demoPhoneEmail(phone) === email);
}
export function normalizeDemoPhone(raw: string) {
  let phone = raw.replace(/[\s()-]/g, '');
  if (/^\+84\d{9}$/.test(phone)) phone = '0' + phone.slice(3);
  if (/^\+959\d{7,9}$/.test(phone)) phone = '0' + phone.slice(3);
  if (!/^\+?\d{8,15}$/.test(phone)) return null;
  return phone;
}
export function demoPhoneNeedsOtp(phone: string) { return otpPhones.has(phone); }
export function demoPhoneEmail(phone: string) { return `phone-${createHash('sha256').update(phone).digest('hex')}@demo.mingalar.invalid`; }
export function isDemoPhoneEmail(email: string) { return email.endsWith('@demo.mingalar.invalid'); }
export function demoPhoneEnabled() { return process.env.DEMO_PHONE_LOGIN === '1'; }
