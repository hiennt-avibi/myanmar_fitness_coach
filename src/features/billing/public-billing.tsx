'use client';
import { useEffect, useState } from 'react';
import { AuthView } from '../authentication/auth-view';
import { PlansSheet } from './plans-sheet';
import { useLanguage } from '@/shared/language';
import { plansUi } from '@/locales/plans-ui';
import { Button } from '@/components/ui/button';
import type { PublicBillingView } from '@/shared/billing';

/** Browse first, authenticate only to continue. MyID/SMS adapters can resolve the existing session later. */
export function PublicBilling({ signedIn }: { signedIn: () => Promise<void> }) {
  const { locale } = useLanguage(), x = plansUi[locale === 'my-MM' ? 'my' : 'en'];
  const [catalog, setCatalog] = useState<PublicBillingView | null>(null), [failed, setFailed] = useState(false), [login, setLogin] = useState(false);
  async function load() { setFailed(false); try {
    const r = await fetch('/api/billing/catalog', { cache: 'no-store' }); if (!r.ok) throw Error();
    setCatalog(await r.json());
  } catch { setFailed(true); } }
  useEffect(() => { void load(); }, []);
  if (login) return <><div className="ds-billing-back"><Button variant="outline" onClick={() => setLogin(false)}>{x.viewPrices}</Button></div><AuthView signedIn={signedIn}/></>;
  return <div className="app-shell billing-route"><main className="main-column">
    {catalog ? <PlansSheet catalog={catalog} signIn={() => setLogin(true)}/> : <section className="ds-plans ds-billing-page ds-public-loading" aria-busy={!failed}><h1>{x.title}</h1>{failed ? <><p role="alert">{x.loadFailed}</p><Button onClick={() => void load()}>{x.retry}</Button></> : <div className="sk sk-card"/>}</section>}
  </main></div>;
}
