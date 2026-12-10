import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';
import { appOrigins } from './origins';
import { demoPhoneEmail, isPhoneAdmin, normalizeDemoPhone } from './demo-phone';

// /admin CMS: its own username + password from server env (ADMIN_USERNAME / ADMIN_PASSWORD), never a product login.
// Session = short-lived HMAC-signed HttpOnly cookie. Product admins (ADMIN_EMAILS + CMS grants) get every feature unlocked.
const COOKIE = 'mf_cms', TTL = 8 * 3600;
const secret = () => process.env.BETTER_AUTH_SECRET || process.env.ADMIN_PASSWORD || '';
const sha = (s: string) => createHash('sha256').update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));
const sign = (exp: number) => createHmac('sha256', secret()).update(`cms:${exp}`).digest('base64url');
const attempts = new Map<string, number[]>();

export function cmsConfigured() { return !!(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD && secret()); }
export function cmsLogin(raw: unknown, ip: string) {
  if (!cmsConfigured()) throw new ApiError(503, 'ADMIN_NOT_CONFIGURED');
  const now = Date.now(), recent = (attempts.get(ip) ?? []).filter(t => now - t < 10 * 60000);
  if (recent.length >= 8) throw new ApiError(429, 'PLEASE_WAIT');
  const { username, password } = z.object({ username: z.string().min(1).max(200), password: z.string().min(1).max(500) }).strict().parse(raw);
  const ok = same(username, process.env.ADMIN_USERNAME!) && same(password, process.env.ADMIN_PASSWORD!);
  if (!ok) { attempts.set(ip, [...recent, now]); throw new ApiError(401, 'INVALID_LOGIN'); }
  attempts.delete(ip);
  const exp = Math.floor(now / 1000) + TTL;
  return `${COOKIE}=${exp}.${sign(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${TTL}`;
}
export const cmsLogout = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
export function hasCms(request: Request) {
  if (!cmsConfigured()) return false;
  const raw = (request.headers.get('cookie') ?? '').split(';').map(s => s.trim()).find(s => s.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';
  const [expText, sig] = raw.split('.'); const exp = Number(expText);
  if (!exp || !sig || exp < Date.now() / 1000) return false;
  const want = sign(exp);
  return want.length === sig.length && timingSafeEqual(Buffer.from(want), Buffer.from(sig));
}
export function requireCms(request: Request) { if (!hasCms(request)) throw new ApiError(401, 'ADMIN_LOGIN_REQUIRED'); }
/** POSTs to the CMS must come from this site (SameSite cookie + Origin check). */
export function requireSameOrigin(request: Request) {
  const origin = request.headers.get('origin'), host = request.headers.get('host');
  if (!origin) throw new ApiError(403, 'FORBIDDEN');
  // The reverse proxy can forward an internal Host. Trust only the configured
  // exact public origin(s), never an arbitrary forwarded-host header.
  const configured=appOrigins();
  if(process.env.BETTER_AUTH_URL){if(!configured.includes(origin))throw new ApiError(403,'FORBIDDEN');return;}
  // Local installations without a configured public URL still require exact host matching.
  try{if(!host||new URL(origin).host!==host)throw new Error('Origin mismatch');}
  catch{throw new ApiError(403,'FORBIDDEN');}
}

const envAdmins = () => (process.env.ADMIN_EMAILS ?? '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
export async function isProductAdmin(email?: string | null) {
  if (!email) return false; const e = email.toLowerCase();
  return isPhoneAdmin(e) || envAdmins().includes(e) || !!(await prisma.adminGrant.findUnique({ where: { email: e } }));
}
export async function isAdminUser(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  return isProductAdmin(u?.email);
}
export async function listGrants() {
  const rows = await prisma.adminGrant.findMany({ orderBy: { grantedAt: 'desc' } });
  const users = await prisma.user.findMany({ where: { email: { in: rows.map(r => r.email) } }, select: { email: true, name: true } });
  const labels = new Map(users.map(u => [u.email, u.name.match(/^Demo (\+?\d{8,15})$/)?.[1] ?? u.email]));
  const phoneAdmins = ['0989403965', '0963948901'].filter(p => isPhoneAdmin(demoPhoneEmail(p)));
  return { env: [...envAdmins(), ...phoneAdmins], granted: rows.map(r => ({ email: r.email, label: labels.get(r.email) ?? r.email, grantedAt: r.grantedAt })) };
}
const emailSchema = z.object({ email: z.string().trim().toLowerCase().max(200).transform(value => {
  const phone = normalizeDemoPhone(value);
  return phone ? demoPhoneEmail(phone) : value;
}).pipe(z.string().email()) }).strict();
export async function grantAdmin(raw: unknown) { const { email } = emailSchema.parse(raw); await prisma.adminGrant.upsert({ where: { email }, create: { email }, update: {} }); return listGrants(); }
export async function revokeAdmin(raw: unknown) { const { email } = emailSchema.parse(raw); await prisma.adminGrant.deleteMany({ where: { email } }); return listGrants(); }
/** Who made a CMS change, for the ledger and purchase log. The CMS has one shared login, so this names the login
 *  session (first characters of its signature) and the client IP; per-person CMS accounts would be needed for names. */
export function cmsActor(request: Request) {
  const raw = (request.headers.get('cookie') ?? '').split(';').map(s => s.trim()).find(s => s.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';
  const session = raw.split('.')[1]?.slice(0, 6) ?? '?';
  const ip = (request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local').slice(0, 45);
  return `CMS ${process.env.ADMIN_USERNAME ?? 'admin'} · phiên ${session} · IP ${ip}`;
}
