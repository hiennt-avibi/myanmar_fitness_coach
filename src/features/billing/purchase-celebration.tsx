'use client';
import { Play } from '@/shared/app-icons';
import { useEffect, useMemo, useRef } from 'react';
import { Check, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BeeMessage } from '../gamification/mascot';
import { useLanguage } from '@/shared/language';
import { plansUi } from '@/locales/plans-ui';
import type { BillingPackageView, FeatureKey } from '@/shared/billing';

// Coach congratulation after a package is activated: one orchestrated moment (confetti in DS colours + the Bee),
// focus moves to the main action, Escape closes, motion is skipped under reduced motion (CSS).
const COLORS = ['var(--ds-primary)', 'var(--ds-success)', 'var(--ds-water)', '#f59e0b', 'var(--ds-primary-soft)'];
export type Purchased = { pkg: BillingPackageView; until: string | null; unlocked: FeatureKey[] };

export function PurchaseCelebration({ data, onStart, onClose }: { data: Purchased; onStart: () => void; onClose: () => void }) {
  const { locale } = useLanguage(), L = locale === 'my-MM' ? 'my' : 'en', x = plansUi[L];
  const start = useRef<HTMLButtonElement>(null);
  const pieces = useMemo(() => Array.from({ length: 44 }, (_, i) => ({ left: (i * 37) % 100, delay: (i % 11) * 0.05, dur: 2 + (i % 7) * 0.22, size: 6 + (i % 5) * 2,
    color: COLORS[i % COLORS.length], spin: (i % 2 ? 1 : -1) * (300 + (i % 6) * 80), drift: ((i % 9) - 4) * 14, round: i % 3 === 0 })), []);
  useEffect(() => {
    start.current?.focus(); try { navigator.vibrate?.([25, 40, 50]); } catch { /* optional */ }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, []);
  const name = L === 'my' ? data.pkg.nameMy : data.pkg.nameEn, num = new Intl.NumberFormat('en-US').format(data.pkg.credits);
  return <div className="ds-congrats" role="dialog" aria-modal="true" aria-labelledby="congrats-title">
    <div className="ds-congrats-confetti" aria-hidden="true">{pieces.map((p, i) => <i key={i} style={{ left: `${p.left}%`, width: p.size, height: p.round ? p.size : p.size * 0.45, background: p.color,
      borderRadius: p.round ? '50%' : 2, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, ['--spin' as string]: `${p.spin}deg`, ['--drift' as string]: `${p.drift}px` }}/>)}</div>
    <div className="ds-congrats-card">
      <BeeMessage state="celebrating" size={84} text={x.congratsCoach}/>
      <h2 id="congrats-title">{x.congratsTitle(name)}</h2>
      <div className="ds-congrats-chips">
        {data.pkg.credits > 0 && <span className="credits"><Zap size={14} aria-hidden="true"/>{x.congratsCredits(num)}</span>}
        {data.until && <span>{x.congratsUntil(L === 'my' ? new Date(data.until).toLocaleDateString('en-GB') : new Date(data.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</span>}
      </div>
      {data.unlocked.length > 0 && <div className="ds-congrats-unlocked"><small>{x.congratsUnlocked}</small>
        <ul>{data.unlocked.map((f, i) => <li key={f} style={{ ['--i' as string]: i }}><Check size={16} aria-hidden="true"/>{x.features[f]}</li>)}</ul></div>}
      <Button ref={start} type="button" size="lg" onClick={onStart}><Play size={18}/>{x.congratsStart}</Button>
      <Button type="button" variant="ghost" onClick={onClose}>{x.congratsLater}</Button>
    </div>
  </div>;
}
