'use client';
import { useEffect, useState } from 'react';
import { ChevronDown, Crown, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { plansUi } from '@/locales/plans-ui';
import { openPlans } from './use-billing';

type Prize = { enabled: false } | { enabled: true; month: string; resetsOn: string; currency: string; pool: number; amounts: number[]; rules: { workout: number; water: number; streak7: number; monthlyPackage: number };
  top: { rank: number; name: string; xp: number; me: boolean; prize: number }[]; me: { rank: number | null; xp: number; eligible: boolean } };
const num = (n: number) => new Intl.NumberFormat('en-US').format(n);

/** Monthly prize (Mytel proposal), shown on Progress only while the CMS turns it on. Public names only. */
export function PrizeCard() {
  const [p, setP] = useState<Prize | null>(null), { locale } = useLanguage(), L = locale === 'my-MM' ? 'my' : 'en', x = plansUi[L];
  useEffect(() => { trainingApi<Prize>('prize').then(setP).catch(() => setP(null)); }, []);
  if (!p?.enabled) return null;
  const rows = Array.from({ length: Math.max(p.amounts.length, 1) }, (_, i) => p.top[i] ?? null);
  return <section className="ds-prize" aria-labelledby="prize-title">
    <header className="ds-prize-head">
      <span className="ds-prize-ico" aria-hidden="true"><Trophy size={24}/></span>
      <span><h2 id="prize-title">{x.prizeTitle}</h2><small>{x.prizeSub}</small></span>
      <strong className="ds-prize-pool">{num(p.pool)} <small>{p.currency}</small></strong>
    </header>
    <ol className="ds-prize-board">{rows.map((r, i) => <li key={i} className={`${r?.me ? 'me' : ''} ${i < 3 ? `top${i + 1}` : ''}`}>
      <b className="ds-prize-rank">{i + 1}</b>
      <span className="ds-prize-name">{r ? r.name : '—'}</span>
      <span className="ds-prize-xp">{r ? `${num(r.xp)} ${x.xp}` : ''}</span>
      <span className="ds-prize-amt">{num(p.amounts[i] ?? 0)}</span>
    </li>)}</ol>
    {!p.top.length && <p className="ds-prize-note">{x.prizeEmpty}</p>}
    {p.me.eligible && p.me.rank ? <p className="ds-prize-me">{x.prizeYou(p.me.rank, num(p.me.xp))}</p>
      : <Button type="button" variant="outline" onClick={() => openPlans()}><Crown size={18}/>{x.prizeJoin}</Button>}
    <details className="ds-prize-rules"><summary>{x.prizeRules}<ChevronDown size={16} aria-hidden="true"/></summary>
      <ul>{(['workout', 'water', 'streak7', 'monthlyPackage'] as const).filter(k => p.rules[k] > 0).map(k => <li key={k}><span>{x.prizeRule[k]}</span><b>+{p.rules[k]} {x.xp}</b></li>)}</ul>
      <small>{x.prizeResets(new Date(p.resetsOn + 'T00:00:00').toLocaleDateString(L === 'my' ? 'my-MM' : 'en-GB', { day: 'numeric', month: 'long' }))}</small>
    </details>
  </section>;
}
