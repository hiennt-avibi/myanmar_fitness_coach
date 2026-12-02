import { authRequest } from './auth-request';

let pending: Promise<void> | undefined;
/** One bootstrap per tab; Web Locks serialize first visits across tabs when supported. */
export function ensureGuestSession() {
  if (pending) return pending;
  const create = async () => {
    const { response, body } = await authRequest<{ user?: unknown } | null>('/api/auth/get-session');
    if (!response.ok) throw Error('SESSION_UNAVAILABLE');
    if (body?.user) return;
    const { response: created } = await authRequest('/api/auth/sign-in/anonymous', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    }, 45000);
    if (!created.ok) throw Error('SESSION_UNAVAILABLE');
    const { response: confirmed, body: session } = await authRequest<{ user?: unknown } | null>('/api/auth/get-session');
    if (!confirmed.ok || !session?.user) throw Error('SESSION_UNAVAILABLE');
  };
  pending = (navigator.locks ? navigator.locks.request('mingalar-guest-session', create) : create()).finally(() => { pending = undefined; });
  return pending;
}
