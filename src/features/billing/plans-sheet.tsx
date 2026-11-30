'use client';
import { useContext, useEffect, useState } from 'react';
import { ArrowLeft, Check, Crown, Loader2, Lock, Minus, Sparkles, Trophy, Zap } from 'lucide-react';
import { trainingApi } from '@/shared/client';
import { PurchaseCelebration, type Purchased } from './purchase-celebration';
import { Button } from '@/components/ui/button';
import { AppContext } from '@/shared/app-context';
import { useLanguage } from '@/shared/language';
import { plansUi } from '@/locales/plans-ui';
import { FEATURES, type BillingPackageView, type BillingView, type PublicBillingView, type CreditAction, type FeatureKey } from '@/shared/billing';
import { loadBilling, openPlans, useBilling } from './use-billing';

const money = (n: number, currency: string) => `${new Intl.NumberFormat('en-US').format(n)} ${currency}`;
const num = (n: number) => new Intl.NumberFormat('en-US').format(n);
const useText = () => { const { locale } = useLanguage(); const L = locale === 'my-MM' ? 'my' as const : 'en' as const; return { L, x: plansUi[L] }; };
const nameOf = (p: BillingPackageView, L: 'en' | 'my') => L === 'my' ? p.nameMy : p.nameEn;
const tagOf = (p: BillingPackageView, L: 'en' | 'my') => (L === 'my' ? p.taglineMy : p.taglineEn) || '';

/** Top-right: current package + credits left; opens the plans sheet. */
export function PlanBadge() {
  const { billing } = useBilling(), { x, L } = useText();
  const pkg = billing?.packages.find(p => p.id === billing.packageId);
  const label = pkg ? nameOf(pkg, L) : x.free;
  // credits are always visible: the live balance, or ∞ while the CMS free mode is on (nothing is spent)
  const credits = billing ? (billing.freeMode ? '∞' : num(billing.credits.total)) : null;
  return <button type="button" className={`ds-plan-badge ${pkg ? 'premium' : ''} ${billing && !billing.freeMode && billing.credits.total === 0 ? 'empty' : ''}`} onClick={() => openPlans()} aria-label={`${x.yourPlan}: ${label}${billing ? ` · ${billing.freeMode ? x.unlimited : `${billing.credits.total} ${x.credits}`}` : ''}`}>
    <Crown size={16} aria-hidden="true"/><span className="ds-plan-badge-name">{label}</span>
    {credits && <b className="ds-plan-badge-credits" aria-hidden="true"><Zap size={12}/>{credits}</b>}
  </button>;
}

/** Small lock tag for an item the user's package does not include. */
export function PremiumTag() {
  const { x } = useText();
  return <span className="ds-premium-tag"><Lock size={12} aria-hidden="true"/>{x.locked}</span>;
}

/** Locked state for a screen: feature not in the package, or no credits left for an AI action. */
export function LockedPanel({ feature, noCredits }: { feature: FeatureKey; noCredits?: boolean }) {
  const { x } = useText();
  return <section className="ds-locked" aria-labelledby="locked-title">
    <span className="ds-locked-ico" aria-hidden="true">{noCredits ? <Zap size={26}/> : <Lock size={26}/>}</span>
    <h2 id="locked-title">{noCredits ? x.noCredits : x.features[feature]}</h2>
    <p>{noCredits ? x.noCreditsBody : x.lockedBody}</p>
    <Button type="button" onClick={() => openPlans(feature)}><Crown size={18}/>{x.seePlans}</Button>
  </section>;
}

/** "Uses 1 credit · 18 left" line under an AI action (hidden in free mode). */
export function CreditCost({ action }: { action: CreditAction }) {
  const { billing } = useBilling(), { x } = useText();
  if (!billing || billing.freeMode || !billing.costs[action]) return null;
  return <small className="ds-credit-cost"><Zap size={13} aria-hidden="true"/>{x.costLine(billing.costs[action])} · {num(billing.credits.total)} {x.creditsLeft.toLowerCase()}</small>;
}

/** Full-page package and credit wallet. Uses the existing preview/demo purchase flow. */
export function PlansSheet({ catalog, signIn }: { catalog?: PublicBillingView; signIn?: () => void }) {
  const [focus, setFocus] = useState<FeatureKey | null>(null), [pick, setPick] = useState<string | null | undefined>(undefined), [topupPick, setTopupPick] = useState<string | null>(null), [cartIds, setCartIds] = useState<string[]>([]);
  // proposal billing flow: choose → confirm with Mytel (one tap, preview until billing is live); wallet history below
  const [buying, setBuying] = useState(false), [requestId, setRequestId] = useState(''), [party, setParty] = useState<Purchased | null>(null);
  const [step, setStep] = useState<'choose' | 'confirm'>('choose'), [usage, setUsage] = useState<{ id: string; delta: number; action: string; createdAt: string }[] | null>(null);
  const { billing: signedInBilling } = useBilling(!catalog), { x, L } = useText();
  const context = useContext(AppContext);
  const notify = (message: string, error?: boolean) => context?.notify(message, error);
  const account = catalog ? null : signedInBilling;
  const billing = catalog ?? account;
  // demo purchase (CMS switch): confirming activates the package now, then the coach celebrates; otherwise a preview note
  // one confirmation for everything selected (package and/or credits); each item is its own demo purchase with its
  // own request id, so a retry never applies an item twice and a failure keeps the items not yet bought selected
  async function confirmBuy() {
    if (!cart.length || buying) return;
    if (!billing?.demoPurchase) { notify(billing?.freeMode ? x.demoFree : x.demo); setStep('choose'); return; }
    setBuying(true);
    try { let last: BillingView | null = null;
      for (const item of cart) {
        const r = await trainingApi<{ applied: boolean; billing: BillingView }>('billing/demo-purchase', { packageId: item.id, requestId: `${requestId}-${item.id}` });
        last = r.billing; if (item.kind === 'subscription') setPick(null); else setTopupPick(null);
      }
      await loadBilling(true); setStep('choose');
      const sub = cart.find(p => p.kind === 'subscription'), shown = sub ?? cart[0];
      const pkg = last?.packages.find(p => p.id === shown.id) ?? shown;
      setParty({ pkg, until: pkg.kind === 'subscription' ? last?.packageUntil ?? null : null, unlocked: pkg.kind === 'subscription' && last ? pkg.features.filter(f => last!.gated.includes(f)) : [] });
    } catch { await loadBilling(true); notify(x.buyFailed, true); } finally { setBuying(false); }
  }
  const free = billing?.packages.find(p => p.kind === 'free'), subs = billing?.packages.filter(p => p.kind === 'subscription') ?? [], topups = billing?.packages.filter(p => p.kind === 'topup') ?? [];
  const columns = [...(free ? [free] : []), ...subs];
  const selectedSub = pick === undefined ? subs.find(p => p.recommended) ?? subs[0] : subs.find(p => p.id === pick);
  const selectedTopup = topups.find(p => p.id === topupPick);
  // Group by currency rather than adding unlike currencies configured in CMS.
  const totals = [selectedSub, selectedTopup].filter((p): p is BillingPackageView => !!p).reduce<Record<string, number>>((sum, p) => {
    sum[p.currency] = (sum[p.currency] ?? 0) + p.price; return sum;
  }, {});
  const selected = [selectedSub, selectedTopup].filter((p): p is BillingPackageView => !!p);
  const totalText = Object.entries(totals).map(([currency, price]) => money(price, currency)).join(' + ');
  const cart = cartIds.map(id => billing?.packages.find(p => p.id === id && p.kind !== 'free')).filter((p): p is BillingPackageView => !!p);
  const requestSignIn = () => {
    try { sessionStorage.setItem('billing-selection', JSON.stringify({ pick: selectedSub?.id ?? null, topupPick: selectedTopup?.id ?? null })); } catch {}
    signIn?.();
  };
  const beginPurchase = () => { if (!selected.length) return; if (signIn) { requestSignIn(); return; } setCartIds(selected.map(p => p.id)); setRequestId(crypto.randomUUID()); setStep('confirm'); };

  useEffect(() => {
    const feature = new URLSearchParams(window.location.search).get('feature');
    if (FEATURES.includes(feature as FeatureKey)) setFocus(feature as FeatureKey);
    try { const saved = JSON.parse(sessionStorage.getItem('billing-selection') ?? 'null');
      if (saved && (saved.pick === null || typeof saved.pick === 'string') && (saved.topupPick === null || typeof saved.topupPick === 'string')) { setPick(saved.pick); setTopupPick(saved.topupPick); }
      if (!catalog) sessionStorage.removeItem('billing-selection');
    } catch {}
    if (!catalog) { void loadBilling(true); trainingApi<typeof usage>('billing/usage').then(setUsage).catch(() => setUsage([])); }
  }, [!!catalog]);
  const current = account?.packages.find(p => p.id === account.packageId);
  const c = account?.credits, gated = billing?.gated ?? []; // the sheet body is built on every render, also before billing loads
  const content = <>
      <header className="ds-plans-head"><a className="icon-button" href="/" aria-label={x.back}><ArrowLeft size={20}/></a><h1>{x.title}</h1><p id="plans-sub">{x.subtitle}</p></header>
      <div className="ds-plans-body">
        {!catalog && <div className={`ds-plans-current ${current ? 'premium' : ''}`}>
          <span className="ds-plans-crown" aria-hidden="true"><Crown size={22}/></span>
          <span><small>{x.yourPlan}</small><strong>{current ? nameOf(current, L) : x.free}</strong>{current && account?.packageUntil && <small>{x.until} {new Date(account.packageUntil).toLocaleDateString(L === 'my' ? 'my-MM' : 'en-GB')}</small>}</span>
          {c && <span className="ds-plans-wallet"><strong><Zap size={16} aria-hidden="true"/>{!!billing?.freeMode ? '∞' : num(c.total)}</strong><small>{!!billing?.freeMode ? x.unlimited : x.creditsLeft}</small></span>}
        </div>}
        {catalog && <div className="ds-public-billing-note"><strong>{x.publicTitle}</strong><p>{x.publicBody}</p><Button variant="outline" onClick={requestSignIn}>{x.signIn}</Button></div>}
        {c && !!!billing?.freeMode && <ul className="ds-wallet-split" aria-label={x.credits}>
          <li><small>{x.freeToday(c.free, c.freeDaily)}</small></li>{c.package > 0 && <li><small>{x.fromPackage}: {num(c.package)}</small></li>}{c.topup > 0 && <li><small>{x.fromTopup}: {num(c.topup)}</small></li>}
        </ul>}
        {billing?.freeMode && <p className="ds-plans-free" role="note"><Sparkles size={18} aria-hidden="true"/><span>{x.freeMode}</span></p>}
        {billing?.prize.enabled && <p className="ds-plans-prize" role="note"><Trophy size={18} aria-hidden="true"/><span>{x.prizeBanner(money(billing.prize.pool, billing.prize.currency))}</span></p>}

        <h3>{x.compare}</h3>
        <div className="ds-matrix-wrap"><table className="ds-matrix" style={{ ['--cols' as string]: columns.length }}>
          <thead><tr><th scope="col"><span className="sr-only">{x.compare}</span></th>{columns.map(p => <th key={p.id} scope="col" className={p.recommended ? 'rec' : ''}>{nameOf(p, L)}{tagOf(p, L) && <small>{tagOf(p, L)}</small>}</th>)}</tr></thead>
          <tbody>
            <tr className="ds-matrix-credits"><th scope="row">{x.credits}</th>{columns.map(p => <td key={p.id}><b>{num(p.credits)}</b><small>{p.kind === 'free' ? x.perPeriod(1) : x.perPeriod(p.durationDays)}</small></td>)}</tr>
            <tr className="ds-matrix-plan"><th scope="row">{x.planRow}</th>{columns.map(p => <td key={p.id}>{p.planMoves > 0 ? <small className="basic">{x.planBasic(p.planMoves)}</small> : <small className="full">{x.planFull}</small>}</td>)}</tr>
            {FEATURES.filter(f => gated.includes(f)).map((f, i) => <tr key={f} className={focus === f ? 'focus' : ''} style={{ ['--i' as string]: i }}>
              <th scope="row">{x.features[f]}</th>{columns.map(p => <td key={p.id}>{p.features.includes(f) ? <Check size={18} className="yes" aria-label="✓"/> : <Minus size={16} className="no" aria-label="—"/>}</td>)}
            </tr>)}
            <tr className="ds-matrix-always"><th scope="row"><span className="ds-matrix-always-label">{x.alwaysFree}</span>{[...x.freeItems, ...FEATURES.filter(f => !gated.includes(f)).map(f => x.features[f])].join(' · ')}</th>{columns.map(p => <td key={p.id}><Check size={18} className="yes" aria-label="✓"/></td>)}</tr>
          </tbody>
        </table></div>
        <p className="ds-plans-rule"><Zap size={14} aria-hidden="true"/>{x.creditRule}</p>

        <h3>{x.choose}</h3>
        <div className="ds-pkgs" role="group" aria-label={x.choose}>
          {subs.map(p => { const on = selectedSub?.id === p.id; return <button key={p.id} type="button" aria-pressed={on} className={`ds-pkg ${on ? 'on' : ''}`} onClick={() => setPick(on ? null : p.id)}>
            {p.recommended && <em>{x.recommended}</em>}
            <span className="ds-pkg-name">{nameOf(p, L)}</span>
            {tagOf(p, L) && <small className="ds-pkg-tag">{tagOf(p, L)}</small>}
            <strong>{money(p.price, p.currency)}</strong>
            <small className="ds-pkg-credits"><Zap size={12} aria-hidden="true"/>{num(p.credits)} {x.perPeriod(p.durationDays)}</small>
            <small>{x.day(p.durationDays)} · {p.autoRenew ? x.renews : x.oneTime}</small>
            <i className="ds-pkg-check" aria-hidden="true"><Check size={14}/></i>
          </button>; })}
        </div>
        {topups.length > 0 && <><h3>{x.topups}</h3><p className="ds-plans-hint">{x.topupHint}</p>
          <div className="ds-topups" role="group" aria-label={x.topups}>{topups.map(p => { const on = selectedTopup?.id === p.id; return <button key={p.id} type="button" aria-pressed={on} className={`ds-topup ${on ? 'on' : ''}`} onClick={() => setTopupPick(on ? null : p.id)}>
            <b><Zap size={14} aria-hidden="true"/>{num(p.credits)}</b><span>{money(p.price, p.currency)}</span></button>; })}</div></>}
        {!catalog && <details className="ds-plans-history"><summary>{x.history}</summary>
          {!usage ? <p className="ds-plans-hint">…</p> : !usage.length ? <p className="ds-plans-hint">{x.historyEmpty}</p> : <ul>{usage.map(u => <li key={u.id}>
            <span>{u.action.startsWith('grant:') ? `${x.granted} ${u.action.slice(6)}` : x.actions[u.action as CreditAction] ?? u.action}</span>
            <time dateTime={u.createdAt}>{new Date(u.createdAt).toLocaleString(L === 'my' ? 'my-MM' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
            <b className={u.delta < 0 ? 'neg' : ''}>{u.delta > 0 ? '+' : ''}{num(u.delta)}</b></li>)}</ul>}
        </details>}
      </div>
      {step === 'choose' && <div className="ds-plans-cta ds-plans-actions">
        {selected.length > 1 && <p className="ds-billing-items" aria-live="polite">{selected.map(p => nameOf(p, L)).join(' + ')}</p>}
        <Button type="button" size="lg" disabled={!selected.length} aria-live="polite" onClick={beginPurchase}>{selectedSub ? <Crown size={18}/> : <Zap size={18}/>}
          {selected.length > 1 ? x.ctaBoth(totalText) : selected.length === 1 ? x.cta(nameOf(selected[0], L), money(selected[0].price, selected[0].currency)) : x.ctaNone}</Button>
        <small>{x.demo}</small>
      </div>}
      {cart.length > 0 && step === 'confirm' && <div className="ds-confirm" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <div className="ds-confirm-card">
          <span className="ds-confirm-brand" aria-hidden="true">Mytel</span>
          <h3 id="confirm-title">{x.confirmTitle}</h3>
          <ul className="ds-confirm-items">{cart.map(item => <li key={item.id}>
            <span><strong>{nameOf(item, L)}</strong><code>{item.code}</code><small><Zap size={12} aria-hidden="true"/>{x.confirmBody(num(item.credits), item.kind === 'topup' ? x.oneTime : x.day(item.durationDays), item.kind === 'topup' ? x.topupHint : item.autoRenew ? x.renews : x.oneTime)}</small></span>
            {cart.length > 1 && <b>{money(item.price, item.currency)}</b>}</li>)}</ul>
          <p className="ds-confirm-price">{Object.entries(cart.reduce<Record<string, number>>((s, p) => { s[p.currency] = (s[p.currency] ?? 0) + p.price; return s; }, {})).map(([cur, v]) => money(v, cur)).join(' + ')}</p>
          <p className="ds-confirm-pay">{x.confirmPay}</p>
          <Button type="button" size="lg" disabled={buying} onClick={() => void confirmBuy()}>{buying ? <Loader2 className="spin" size={18}/> : <Check size={18}/>}{x.confirmBtn}</Button>
          <Button type="button" variant="outline" size="lg" onClick={() => setStep('choose')}>{x.back}</Button>
          <small>{x.demo}</small>
        </div>
      </div>}
    </>;
  return <>{party && <PurchaseCelebration data={party} onStart={() => window.location.assign('/')} onClose={() => setParty(null)}/>}<section className="ds-plans ds-billing-page" aria-describedby="plans-sub">{content}</section></>;
}
