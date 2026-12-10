import { expect, test } from 'vitest';
import { refreshWithRetry } from '../src/shared/retry-refresh';
const nap = async () => {};
test('retries a failed bootstrap read until it succeeds (DEV-ONB-01)', async () => {
  let calls = 0;
  await refreshWithRetry(async () => { calls++; if (calls < 3) throw Error('REQUEST_FAILED'); }, 4, 1, nap);
  expect(calls).toBe(3);
});
test('gives up after the last attempt and reports the error', async () => {
  let calls = 0;
  await expect(refreshWithRetry(async () => { calls++; throw Error('SESSION_UNAVAILABLE'); }, 3, 1, nap)).rejects.toThrow('SESSION_UNAVAILABLE');
  expect(calls).toBe(3);
});
test('does not retry a signed-out session', async () => {
  let calls = 0;
  await expect(refreshWithRetry(async () => { calls++; throw Error('UNAUTHORIZED'); }, 4, 1, nap)).rejects.toThrow('UNAUTHORIZED');
  expect(calls).toBe(1);
});
