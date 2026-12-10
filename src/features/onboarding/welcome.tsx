'use client';
import { useEffect, useState } from 'react';
import { useLanguage } from '@/shared/language';
import { welcome } from '@/locales/workout-voice';
import { QuickOnboarding } from './quick-onboarding';
import type { View } from '@/shared/app-context';

// Welcome before the intake questions (shown once per browser session). Design "Cover" (obW, owner review 2026-12-04):
// full-bleed athlete photo, dark fade at the bottom, orange "Mingalaba!", title, one line, orange Get started.
const KEY = 'mf-welcome-seen';
export function OnboardingStart({ doneView = 'home' }: { doneView?: View }) {
  const { locale } = useLanguage(); const w = welcome[locale === 'my-MM' ? 'my' : 'en'];
  const [seen, setSeen] = useState(true);
  useEffect(() => { try { setSeen(sessionStorage.getItem(KEY) === '1'); } catch { setSeen(false); } }, []);
  if (seen) return <QuickOnboarding doneView={doneView}/>;
  const go = () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* optional */ } setSeen(true); };
  return <section className="ob3 ob3-cover">
    <img className="ob3c-photo" src="/images/onboarding/cover.webp" alt="" draggable={false}/>
    <div className="ob3c-shade" aria-hidden="true"/>
    <div className="ob3c-text"><p className="ob3c-hi">{w.hi}</p><h1>{w.title}</h1><p className="ob3c-sub">{w.lead}</p></div>
    <div className="ob3-foot"><button type="button" className="ob3-next" onClick={go}>{w.go}</button></div>
  </section>;
}
