import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('Sign out is on Me only, not Settings', () => {
  const settings = readFileSync(new URL('../src/features/me/settings-screen.tsx', import.meta.url), 'utf8');
  const me = readFileSync(new URL('../src/features/me/me-view.tsx', import.meta.url), 'utf8');
  expect(settings).not.toContain('SignOutRow');
  expect(me).toContain('SignOutRow');
  expect(me).toContain('pill');
});

test('Sign out is immediate (no confirmation dialog) and the signed-out app opens Sign in', () => {
  const out = readFileSync(new URL('../src/features/profile/sign-out.tsx', import.meta.url), 'utf8');
  const pub = readFileSync(new URL('../src/features/home/public-home.tsx', import.meta.url), 'utf8');
  expect(out).not.toContain('Dialog');
  expect(out).toContain('SIGNED_OUT_FLAG');
  expect(pub).toContain("peekSignedOut() ? 'login'");
});

test('Notifications no longer show the Web Push key note', () => {
  const inbox = readFileSync(new URL('../src/features/gamification/inbox-view.tsx', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../src/locales/me-ui.ts', import.meta.url), 'utf8');
  expect(inbox).not.toContain('pushOff');
  expect(ui).not.toContain('Web Push');
});
