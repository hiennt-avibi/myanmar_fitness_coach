'use client';
import type { ReactNode } from 'react';

// Progress ring around a stat icon (DESIGN.md section 8, stat card). The arc draws in from 0 on mount and moves
// smoothly when the value changes; colour comes from the card (`--ring`).
export function StatRing({ pct, children }: { pct: number; children: ReactNode }) {
  const r = 20, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return <span className="ds-ring" aria-hidden="true">
    <svg viewBox="0 0 48 48" width="48" height="48">
      <circle className="ds-ring-track" cx="24" cy="24" r={r}/>
      <circle className="ds-ring-arc" cx="24" cy="24" r={r} strokeDasharray={c} style={{ ['--ring-off' as string]: String(c * (1 - p / 100)), ['--ring-len' as string]: String(c) }}/>
    </svg>
    <span className="ds-ring-ico">{children}</span>
  </span>;
}
