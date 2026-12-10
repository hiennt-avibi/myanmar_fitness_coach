'use client';
import { useEffect, useMemo } from 'react';
import { BeeMessage } from './mascot';

// Full-screen confetti burst + AI-coach congratulation card. Auto-closes; respects reduced motion (CSS).
const COLORS = ['#8a6dff', '#6842ff', '#ec4899', '#f97316', '#facc15', '#22c55e', '#38bdf8'];
export function CelebrateBurst({ text, extra, closeLabel, onClose }: { text: string; extra?: string; closeLabel: string; onClose: () => void }) {
  const pieces = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    left: Math.random() * 100, delay: Math.random() * 0.6, dur: 2.2 + Math.random() * 1.6, size: 6 + Math.random() * 8,
    color: COLORS[i % COLORS.length], spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540), drift: (Math.random() - 0.5) * 120, round: i % 4 === 0,
  })), []);
  useEffect(() => { try { navigator.vibrate?.([30, 40, 60]); } catch { /* optional */ } const id = setTimeout(onClose, 7000); return () => clearTimeout(id); }, []);
  return <div className="celebrate" role="dialog" aria-live="polite" aria-label={text}>
    <div className="celebrate-confetti" aria-hidden="true">{pieces.map((p, i) => <i key={i} style={{ left: `${p.left}%`, width: p.size, height: p.round ? p.size : p.size * 0.45, background: p.color, borderRadius: p.round ? '50%' : 2,
      animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, ['--spin' as string]: `${p.spin}deg`, ['--drift' as string]: `${p.drift}px` }}/>)}</div>
    <div className="celebrate-card"><BeeMessage state="celebrating" size={72} text={text}/>{extra && <strong className="celebrate-xp">{extra}</strong>}
      <button type="button" className="button primary" onClick={onClose}>{closeLabel}</button></div>
  </div>;
}
