'use client';
import { useContext, useEffect, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Crown, Loader2, Lock, Minus, Sparkles, Trophy, Zap } from 'lucide-react';
import { trainingApi } from '@/shared/client';
import { PurchaseCelebration, type Purchased } from './purchase-celebration';
import { Button } from '@/components/ui/button';
import { AppContext } from '@/shared/app-context';
import { useLanguage } from '@/shared/language';
import { plansUi } from '@/locales/plans-ui';
import { BillingCoachNotice } from './billing-notice';
import { FEATURES, daysLeft, type BillingPackageView, type BillingView, type PublicBillingView, type CreditAction, type FeatureKey } from '@/shared/billing';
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
  return <PlanBadgeButton label={label} credits={billing?.credits.total ?? null} premium={!!pkg} ariaLabel={`${x.yourPlan}: ${label}${billing ? ` · ${billing.credits.total} ${x.credits}` : ''}`}/>;
}

/** Profile banner (owner request 2026-12-04, replaces the header badge): package, credits left, opens the plans sheet. */
export function PlanBanner() {
  const { billing } = useBilling(), { x, L } = useText();
  const pkg = billing?.packages.find(p => p.id === billing.packageId);
  const label = pkg ? nameOf(pkg, L) : x.free;
  const left = pkg && billing?.packageUntil ? x.daysLeft(daysLeft(billing.packageUntil)) : null;
  return <button type="button" className={`mf-plan-bn ${pkg ? 'premium' : ''}`} onClick={() => openPlans()}>
    <span className="mf-plan-bn-ic" aria-hidden="true"><Crown size={22}/></span>
    <span className="mf-plan-bn-tx"><small>{x.yourPlan}</small><strong>{label}</strong>
      <span className="mf-plan-bn-meta">{billing ? <><Zap size={13} aria-hidden="true"/>{num(billing.credits.total)} {x.creditsLeft.toLowerCase()}</> : '…'}{left ? ` · ${left}` : ''}</span></span>
    <span className="mf-plan-bn-cta">{x.seePlans}<ChevronRight size={16} aria-hidden="true"/></span>
  </button>;
}

/** Same header control for members and visitors; visitors never load a personal wallet. */
export function PlanBadgeButton({ label, credits = null, premium = false, ariaLabel }: { label: string; credits?: number | null; premium?: boolean; ariaLabel: string }) {
  const fullCredits = credits === null ? null : num(credits);
  const compactCredits = credits === null ? null : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(credits);
  return <button type="button" className={`ds-plan-badge ${premium ? 'premium' : ''} ${credits === 0 ? 'empty' : ''} ${credits === null ? 'no-wallet' : ''}`} onClick={() => openPlans()} aria-label={ariaLabel}>
    <Crown size={16} aria-hidden="true"/><span className="ds-plan-badge-name">{label}</span>
    {fullCredits !== null && <b className="ds-plan-badge-credits" aria-hidden="true" title={fullCredits}><Zap size={12}/><span className="badge-credit-full">{fullCredits}</span><span className="badge-credit-compact">{compactCredits}</span></b>}
  </button>;
}

/** Small lock tag for an item the user's package does not include. */
export function PremiumTag() {
  const { x } = useText();
  // owner 2026-12-05: every locked feature wears the same gold crown, so it reads as "needs a package"
  return <span className="ds-premium-tag mf-crown-badge"><Crown size={12} aria-hidden="true"/>{x.locked}</span>;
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

/** "Uses 1 credit · 18 left" line under an AI action. */
export function CreditCost({ action }: { action: CreditAction }) {
  const { billing } = useBilling(), { x } = useText();
  if (!billing || !billing.costs[action]) return null;
  return <small className="ds-credit-cost"><Zap size={13} aria-hidden="true"/>{x.costLine(billing.costs[action])} · {num(billing.credits.total)} {x.creditsLeft.toLowerCase()}</small>;
}

const SHOW_TOPUPS = true; // owner 2026-11-30: credit packs stay below the packages; one total price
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
    if (!billing?.demoPurchase) { notify(x.demo); setStep('choose'); return; }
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
  const selectedTopup = SHOW_TOPUPS ? topups.find(p => p.id === topupPick) : undefined;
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
        {/* opened from a locked feature (owner 2026-12-05): say which one needs a package, with the same gold crown */}
        {focus && <div className="ds-plans-focus" role="status"><span className="mf-crown-badge"><Crown size={12} aria-hidden="true"/>{x.locked}</span><strong>{x.features[focus]}</strong><small>{x.lockedBody}</small></div>}
        {/* Mytel feedback: subscription packages only. Comparison table, credit packs and history are not shown here. */}
        {account && c && <section className="ds-my-plan" aria-label={x.myPlan}>
          {/* package countdown + credit balance: the one place to see how long the package lasts and what is left */}
          <div className="ds-my-plan-row">
            <span className="ds-my-plan-name"><Crown size={16} aria-hidden="true"/><strong>{current ? nameOf(current, L) : x.free}</strong></span>
            {current && account.packageUntil ? <span className="ds-my-plan-days">{x.daysLeft(daysLeft(account.packageUntil))}</span> : <small>{c.once ? x.freeOnce(c.freeDaily) : x.freeDaily(c.freeDaily)}</small>}
          </div>
          {current && account.packageUntil && <><div className="ds-my-plan-bar" role="progressbar" aria-label={x.daysLeft(daysLeft(account.packageUntil))} aria-valuemin={0} aria-valuemax={current.durationDays} aria-valuenow={Math.min(current.durationDays, daysLeft(account.packageUntil))}><i style={{ width: `${Math.min(100, daysLeft(account.packageUntil) / Math.max(1, current.durationDays) * 100)}%` }}/></div>
            <small className="ds-my-plan-ends">{x.endsOn(new Date(account.packageUntil).toLocaleDateString('en-GB', { timeZone: 'Asia/Yangon' }))}</small></>}
          <div className="ds-my-plan-credits">
            <span><Zap size={16} aria-hidden="true"/><strong>{num(c.total)}</strong> {x.creditsLeft.toLowerCase()}</span>
            <small>{current ? `${x.fromPackage} ${num(c.package)} · ` : ''}{x.fromTopup} {num(c.topup)} · {c.once ? x.freeLeft(c.free, c.freeDaily) : x.freeToday(c.free, c.freeDaily)}</small>
          </div>
        </section>}
        <BillingCoachNotice/>
        <div className="ds-simple-pkgs" role="radiogroup" aria-label={x.choose}>
          {subs.map(p => { const on = selectedSub?.id === p.id; return <button key={p.id} type="button" role="radio" aria-checked={on} aria-pressed={on} className={`ds-simple-pkg ds-pkg ${on ? 'on' : ''}`} onClick={() => setPick(on ? null : p.id)}>
            <i className="ds-simple-radio" aria-hidden="true">{on && <Check size={14}/>}</i>
            <span className="ds-simple-main">
              <span className="ds-simple-name">{nameOf(p, L)}{p.recommended && <em>{x.recommended}</em>}</span>
              {tagOf(p, L) && <small className="ds-simple-tag">{tagOf(p, L)}</small>}
              <small className="ds-simple-meta"><Zap size={12} aria-hidden="true"/>{num(p.credits)} {x.credits} · {x.day(p.durationDays)}</small>
            </span>
            <strong className="ds-simple-price">{money(p.price, p.currency)}</strong>
          </button>; })}
        </div>
        {topups.length > 0 && <section className="ds-simple-topups"><h3>{x.topups}</h3><p className="ds-plans-hint">{x.topupHint}</p>
          <div className="ds-topups" role="group" aria-label={x.topups}>{topups.map(p => { const on = selectedTopup?.id === p.id; return <button key={p.id} type="button" aria-pressed={on} className={`ds-topup ${on ? 'on' : ''}`} onClick={() => setTopupPick(on ? null : p.id)}>
            <b><Zap size={14} aria-hidden="true"/>{num(p.credits)}</b><span>{money(p.price, p.currency)}</span></button>; })}</div></section>}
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
