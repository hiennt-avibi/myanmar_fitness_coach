// After the onboarding answers are saved, a failed or slow bootstrap (502) must not send the user back to the summary:
// the plan already exists on the server. Retry the read a few times; the caller keeps a "saved" flag so the answers
// are never submitted twice.
export async function refreshWithRetry(read: () => Promise<void>, attempts = 4, waitMs = 1500, sleep: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms))): Promise<void> {
  let last: unknown;
  for (let n = 0; n < attempts; n++) {
    try { await read(); return; } catch (error) {
      last = error;
      if (error instanceof Error && error.message === 'UNAUTHORIZED') throw error;
      if (n < attempts - 1) await sleep(waitMs * (n + 1));
    }
  }
  throw last instanceof Error ? last : Error('REQUEST_FAILED');
}
