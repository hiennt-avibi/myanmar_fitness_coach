'use client';
import { playbackSource, prefersLightVideo } from './video-source';

// Background video warm-up: once the plan is known, download its exercise videos one by one (today's day first)
// into the browser cache, so pressing Start plays instantly. Skipped when the device asks to save data.
const warmed = new Set<string>();
let queue: Promise<void> = Promise.resolve();
export function warmVideos(urls: (string | null | undefined)[]) {
  if (typeof window === 'undefined') return;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  const light = prefersLightVideo();
  for (const raw of urls) {
    const url = playbackSource(raw, light);
    if (!url || warmed.has(url)) continue;
    warmed.add(url);
    queue = queue.then(() => fetch(url, { cache: 'force-cache', priority: 'low' } as RequestInit).then(r => (r.ok ? r.arrayBuffer() : null)).then(() => undefined).catch(() => { warmed.delete(url); }));
  }
}
