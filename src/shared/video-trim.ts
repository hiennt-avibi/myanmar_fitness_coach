// Non-destructive video trim (CMS, owner request 2026-12-04): the file stays whole; the app plays and loops only
// [start, end] seconds. Works with the native `loop` attribute: when the clip wraps to 0 or passes `end`, it jumps to `start`.
export type Trim = { start: number; end: number | null };

export function trimOf(e: { videoTrimStart?: number | null; videoTrimEnd?: number | null } | null | undefined): Trim | null {
  if (!e) return null; const start = Math.max(0, e.videoTrimStart ?? 0), end = e.videoTrimEnd ?? null;
  return start > 0 || end !== null ? { start, end } : null;
}

type Frames = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number; cancelVideoFrameCallback?: (id: number) => void };
const watched = new WeakMap<HTMLVideoElement, Trim>();

function keepInside(v: HTMLVideoElement, t: Trim) {
  const end = t.end !== null && Number.isFinite(v.duration) ? Math.min(t.end, v.duration) : t.end;
  if (v.currentTime < t.start - 0.15 || (end !== null && v.currentTime >= end - 0.03)) v.currentTime = t.start;
}

/** Starts watching a video element; safe to call again (only the latest window is used). Frame-accurate where supported. */
export function watchTrim(v: HTMLVideoElement | null, t: Trim | null) {
  if (!v) return; if (!t) { watched.delete(v); return; }
  const first = !watched.has(v); watched.set(v, t);
  if (v.readyState >= 1 && (v.currentTime < t.start || (t.end !== null && v.currentTime >= t.end))) v.currentTime = t.start;
  if (!first) return;
  const f = v as Frames;
  if (f.requestVideoFrameCallback) {
    const tick = () => { const cur = watched.get(v); if (!cur || !v.isConnected) { watched.delete(v); return; } keepInside(v, cur); f.requestVideoFrameCallback!(tick); };
    f.requestVideoFrameCallback(tick);
  }
  // fallback and safety net (paused seeks, browsers without frame callbacks, `loop` wrapping to 0)
  const onTime = () => { const cur = watched.get(v); if (cur) keepInside(v, cur); else v.removeEventListener('timeupdate', onTime); };
  v.addEventListener('timeupdate', onTime);
  v.addEventListener('loadedmetadata', () => { const cur = watched.get(v); if (cur && v.currentTime < cur.start) v.currentTime = cur.start; });
}

/** Props for a <video>: seeks into the window once metadata is known and keeps it looping inside. */
export function trimProps(t: Trim | null) {
  return { ref: (v: HTMLVideoElement | null) => watchTrim(v, t) };
}
