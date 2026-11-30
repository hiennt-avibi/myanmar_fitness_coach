'use client';
import { useLanguage } from '@/shared/language';
import { billingAlert, type BillingAlert, type BillingView } from '@/shared/billing';
import { plansUi } from '@/locales/plans-ui';
import { BeeAvatar } from '../gamification/mascot';
import { openPlans, useBilling } from './use-billing';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Yangon' });

/** The coach's words for a billing alert (package ended, no credits, package ending), or null when all is fine. */
export function alertText(b: BillingView | null, a: BillingAlert, L: 'en' | 'my') {
  if (!a) return null;
  const x = plansUi[L], pkg = a.packageId ? b?.packages.find(p => p.id === a.packageId) : undefined;
  const name = pkg ? (L === 'my' ? pkg.nameMy : pkg.nameEn) : '';
  if (a.kind === 'noCredits') return { text: x.coachNoCredits, cta: x.buyCredits };
  if (a.kind === 'expired') return { text: x.coachExpired(name, day(a.until!)), cta: x.renew };
  return { text: x.coachEnding(name, day(a.until!)), cta: x.renew };
}

/** Same alert as the Today coach line, for the home screen. */
export function useBillingCoachLine() {
  const { billing } = useBilling(), { locale } = useLanguage();
  return alertText(billing, billingAlert(billing), locale === 'my-MM' ? 'my' : 'en');
}

/** The coach tells the user in the chat when credits ran out or the package ended, with a way to buy more.
 *  `outOfCredits` forces the no-credit message after the server refused an action (cost above the balance). */
export function BillingCoachNotice({ outOfCredits = false }: { outOfCredits?: boolean }) {
  const { billing } = useBilling(), { locale } = useLanguage(), L = locale === 'my-MM' ? 'my' : 'en';
  const a = billingAlert(billing), said = alertText(billing, outOfCredits && a?.kind !== 'expired' ? { kind: 'noCredits' } : a, L);
  if (!said) return null;
  return <div className="ds-coach-notice" role="status">
    <BeeAvatar mood="idle" size={36}/>
    <p>{said.text}</p>
    <button type="button" className="button primary" onClick={() => openPlans()}>{said.cta}</button>
  </div>;
}
