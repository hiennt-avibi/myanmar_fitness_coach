import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { googleConfigured } from '../src/server/social-config';
beforeAll(() => {
  vi.stubEnv('GOOGLE_CLIENT_ID', 'test-only.apps.googleusercontent.com');
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'test-only-not-valid-at-google');
});
afterAll(async () => { vi.unstubAllEnvs(); await prisma.$disconnect(); });
test('legacy Google and email entry cannot authenticate or create accounts even with Google credentials configured', async () => {
  expect(googleConfigured()).toBe(true);
  const { auth } = await import('../src/server/auth');
  const before = await prisma.user.count();
  for (const [path, body] of [
    ['sign-in/social', { provider: 'google', callbackURL: '/', disableRedirect: true }],
    ['sign-up/email', { name: 'Blocked', email: 'blocked-auth@example.test', password: 'Never-create-2026' }],
    ['sign-in/email', { email: 'blocked-auth@example.test', password: 'Never-create-2026' }],
  ] as const) {
    const response = await auth.handler(new Request('http://localhost:3000/api/auth/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
      body: JSON.stringify(body),
    }));
    expect(response.status).toBeGreaterThanOrEqual(400);
  }
  expect(await prisma.user.count()).toBe(before);
});
test('missing Google credentials keeps the provider unavailable', () => {
  vi.stubEnv('GOOGLE_CLIENT_SECRET', '');
  expect(googleConfigured()).toBe(false);
});
