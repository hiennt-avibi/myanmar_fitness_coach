export class AuthRequestTimeout extends Error {
  constructor() { super('AUTH_REQUEST_TIMEOUT'); this.name = 'AuthRequestTimeout'; }
}

/** Bound response headers AND body. Do not retry auth writes: a timeout may have committed. */
export async function authRequest<T>(url: string, options: RequestInit = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      (async () => {
        const response = await fetch(url, { ...options, cache: 'no-store', signal: controller.signal });
        const body = await response.json() as T;
        return { response, body };
      })(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => {
        reject(new AuthRequestTimeout()); controller.abort();
      }, timeoutMs); }),
    ]);
  } finally { clearTimeout(timer); }
}
