import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('Sign out is on Me only, not Settings', () => {
  const settings = readFileSync(new URL('../src/features/me/settings-screen.tsx', import.meta.url), 'utf8');
  const me = readFileSync(new URL('../src/features/me/me-view.tsx', import.meta.url), 'utf8');
  expect(settings).not.toContain('SignOutRow');
  expect(me).toContain('SignOutRow');
  expect(me).toContain('pill');
});
