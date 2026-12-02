import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { demoPhoneEmail, normalizeDemoPhone } from '../src/server/demo-phone';

const created = new Set<string>();
beforeAll(() => { vi.stubEnv('DEMO_PHONE_LOGIN', '1'); });
afterAll(async () => { await prisma.user.deleteMany({ where: { id: { in: [...created] } } }); vi.unstubAllEnvs(); await prisma.$disconnect(); });
async function signIn(phone: string, otp?: string, origin = 'http://localhost:3000') {
  const { auth } = await import('../src/server/auth');
  return auth.handler(new Request('http://localhost:3000/api/auth/sign-in/demo-phone', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify({ phone, ...(otp === undefined ? {} : { otp }) }) }));
}
test('phone aliases cannot bypass the two OTP accounts', () => {
  expect(normalizeDemoPhone('+84 989 403 965')).toBe('0989403965');
  expect(normalizeDemoPhone('0963-948-901')).toBe('0963948901');
  expect(normalizeDemoPhone('hello12345678')).toBeNull();
});
test('challenge and invalid OTP create neither an account nor a session', async () => {
  const before = await prisma.user.count(), sessions = await prisma.session.count();
  for (const phone of ['0989403965', '0963948901', '+84989403965']) {
    const challenge = await signIn(phone); expect(challenge.status).toBe(200); expect(await challenge.json()).toEqual({ requiresOtp: true }); expect(challenge.headers.get('set-cookie')).toBeNull();
    expect((await signIn(phone, '111111')).status).toBe(401);
  }
  expect(await prisma.user.count()).toBe(before); expect(await prisma.session.count()).toBe(sessions);
});
test('arbitrary valid number signs in once and returns the same isolated demo identity', async () => {
  const phone = '097' + String(Date.now()).slice(-7);
  const first = await signIn(phone); expect(first.status).toBe(200); expect(await first.json()).toEqual({ success: true }); expect(first.headers.get('set-cookie')).toContain('session_token=');
  const user = await prisma.user.findUniqueOrThrow({ where: { email: demoPhoneEmail(phone) } }); created.add(user.id);
  expect(user.isAnonymous).toBe(false); expect(user.emailVerified).toBe(false);
  expect((await signIn(phone)).status).toBe(200);
  expect(await prisma.user.count({ where: { email: demoPhoneEmail(phone) } })).toBe(1);
  const { requiredUser } = await import('../src/server/auth');
  const cookie = first.headers.getSetCookie().map(x => x.split(';')[0]).join('; ');
  const request = new Request('http://localhost:3000', { headers: { cookie } });
  expect((await requiredUser(request)).id).toBe(user.id);
  vi.stubEnv('DEMO_PHONE_LOGIN', '0'); await expect(requiredUser(request)).rejects.toThrow('UNAUTHORIZED'); vi.stubEnv('DEMO_PHONE_LOGIN', '1');
});
test('untrusted origins, invalid numbers and disabled demo cannot sign in', async () => {
  expect((await signIn('123')).status).toBe(400);
  expect((await signIn('0977777777', undefined, 'https://untrusted.example')).status).toBe(403);
  vi.stubEnv('DEMO_PHONE_LOGIN', '0'); expect((await signIn('0977777777')).status).toBe(403); vi.stubEnv('DEMO_PHONE_LOGIN', '1');
});
test('both designated numbers accept only the supplied demo OTP', async () => {
  for (const phone of ['0989403965', '0963948901']) {
    const existing = await prisma.user.findUnique({ where: { email: demoPhoneEmail(phone) } });
    const r = await signIn(phone, '332004'); expect(r.status).toBe(200); expect(r.headers.get('set-cookie')).toContain('session_token=');
    const user = await prisma.user.findUniqueOrThrow({ where: { email: demoPhoneEmail(phone) } }); if (!existing) created.add(user.id);
  }
});
