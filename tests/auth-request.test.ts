import { afterEach, expect, test, vi } from 'vitest';
import { authRequest, AuthRequestTimeout } from '../src/shared/auth-request';
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test('a stalled auth write exits even if the WebView transport ignores abort; never auto-retries', async () => {
  vi.useFakeTimers(); let signal: AbortSignal | undefined;
  const fetcher = vi.fn((_url: string, options: RequestInit) => { signal = options.signal as AbortSignal; return new Promise<Response>(() => {}); });
  vi.stubGlobal('fetch', fetcher);
  const result = authRequest('/api/auth/sign-up/email', { method: 'POST' }, 45000);
  const rejected = expect(result).rejects.toBeInstanceOf(AuthRequestTimeout);
  await vi.advanceTimersByTimeAsync(45000); await rejected;
  expect(signal?.aborted).toBe(true); expect(fetcher).toHaveBeenCalledTimes(1);
});

test('response body stalls are bounded too', async () => {
  vi.useFakeTimers(); vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: () => new Promise(() => {}) }));
  const result = authRequest('/api/auth/get-session', {}, 5000);
  const rejected = expect(result).rejects.toBeInstanceOf(AuthRequestTimeout);
  await vi.advanceTimersByTimeAsync(5000); await rejected;
});

test('success clears the deadline and preserves HTTP errors for the UI', async () => {
  vi.useFakeTimers(); vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 'USER_ALREADY_EXISTS' }), { status: 422 })));
  const { response, body } = await authRequest<{ code: string }>('/api/auth/sign-up/email');
  expect(response.status).toBe(422); expect(body.code).toBe('USER_ALREADY_EXISTS'); expect(vi.getTimerCount()).toBe(0);
});
