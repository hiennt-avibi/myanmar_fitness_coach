'use client';
import { CalendarCheck } from '@/shared/app-icons';
import { useEffect, useState } from 'react';
import { PlayCircle, Sparkles } from 'lucide-react';
import { useLanguage } from '@/shared/language';
import { welcome } from '@/locales/workout-voice';
import { BeeMessage } from '../gamification/mascot';
import { QuickOnboarding } from './quick-onboarding';
import type { View } from '@/shared/app-context';

// Visual welcome before the intake questions (shown once per browser session).
const KEY = 'mf-welcome-seen';
export function OnboardingStart({ doneView = 'home' }: { doneView?: View }) {
  const { locale } = useLanguage(); const w = welcome[locale === 'my-MM' ? 'my' : 'en'];
  const [seen, setSeen] = useState(true);
  useEffect(() => { try { setSeen(sessionStorage.getItem(KEY) === '1'); } catch { setSeen(false); } }, []);
  if (seen) return <QuickOnboarding doneView={doneView}/>;
  const go = () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* optional */ } setSeen(true); };
  return <section className="welcome-v2">
    <div className="welcome-hero" style={{ backgroundImage: 'url(/images/banners/fullbody.webp)' }}><div><h1>{w.title}</h1><p>{w.lead}</p></div></div>
    <BeeMessage state="pointing" size={64} text={w.bee}/>
    <ul className="welcome-points">
      <li><span className="hv-ico"><CalendarCheck size={22}/></span><strong>{w.p1}</strong></li>
      <li><span className="hv-ico"><PlayCircle size={22}/></span><strong>{w.p2}</strong></li>
      <li><span className="hv-ico"><Sparkles size={22}/></span><strong>{w.p3}</strong></li>
    </ul>
    <div className="welcome-cta"><button type="button" className="start-bar-go" onClick={go}><span>{w.go}</span></button></div>
  </section>;
}
