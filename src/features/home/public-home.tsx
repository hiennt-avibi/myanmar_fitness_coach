'use client';
import { useEffect, useState } from 'react';
import { Activity, ChevronRight, Clock, Plus, Sparkles } from 'lucide-react';
import { Bell, CalendarCheck, Droplet, Flame, Home, Dumbbell, ChartNoAxesCombined, UserRound, Play } from '@/shared/app-icons';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { ThemeToggle } from '@/shared/theme';
import { Logo } from '@/shared/ui';
import { publicHome } from '@/locales/public-home';
import type { View } from '@/shared/app-context';
import { MEMBER_DESTINATIONS, SIGN_IN_DESTINATION } from '@/shared/member-access';
import { AuthView } from '../authentication/auth-view';
import { HOME_BANNERS } from './workout-catalog';
import { PLAN_POSTER } from '../plan/plan-poster';
import { StatRing } from './stat-ring';
import { dsUi } from '@/locales/ds-ui';
import { homeToday } from '@/locales/workout-voice';
import { useGameLanguage } from '@/shared/game-language';
import { PlanBadgeButton } from '../billing/plans-sheet';

/** The member Home layout, with unavailable personal values rather than invented statistics. */
export function PublicHome({ open }: { open: (view: View) => void }) {
  const { locale } = useLanguage(), x = publicHome[locale === 'my-MM' ? 'my' : 'en'], u = useTrainingLanguage().ux;
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'], w = homeToday[locale === 'my-MM' ? 'my' : 'en'];
  return <section className="ds-today public-home">
    <button type="button" className="ds-greeting" onClick={() => open('coach')}><h1>Mingalar Fit</h1><span className="ds-greeting-line"><Sparkles size={16} aria-hidden="true"/><span>{x.intro}</span><ChevronRight size={16} aria-hidden="true"/></span></button>
    <article className="ds-plan" style={{ backgroundImage: `url(${PLAN_POSTER})` }}><div className="ds-plan-body"><small>{u.planSection}</small><h2>{x.plan}</h2><span className="ds-meta"><Clock size={16} aria-hidden="true"/>— {u.min}<Dumbbell size={16} aria-hidden="true"/>— {u.exercises}</span><span className="ds-plan-progress" aria-hidden="true"><i style={{ width: '0%' }}/></span><button type="button" className="ds-btn ds-btn-primary" onClick={() => open('myplan')}><Play size={18}/>{ds.openPlan}</button></div></article>
    <h2 className="ds-section-title">{ds.today}</h2>
    <div className="ds-stats">
      <div className="ds-stat water"><button type="button" className="ds-stat-main" onClick={() => open('water')}><StatRing pct={0}><Droplet size={20}/></StatRing><strong>—<small> / — L</small></strong><small>{w.water}</small></button><button type="button" className="ds-stat-add" onClick={() => open('water')} aria-label={`${w.water} ${w.addGlass}`}><Plus size={16}/>250</button></div>
      <button type="button" className="ds-stat streak" onClick={() => open('journey')}><StatRing pct={0}><Flame size={20}/></StatRing><strong>—</strong><small>{w.streak}</small></button>
      <button type="button" className="ds-stat week" onClick={() => open('myplan')}><StatRing pct={0}><CalendarCheck size={20}/></StatRing><strong>—</strong><small>{w.week}</small></button>
    </div>
    <div className="ds-section-head"><h2 className="ds-section-title">{ds.forYou}</h2><button type="button" className="ds-link" onClick={() => open('discover')}>{ds.seeAll}<ChevronRight size={16} aria-hidden="true"/></button></div>
    <div className="ds-rail">{HOME_BANNERS.slice(0, 5).map(b => <button key={b.key} type="button" className="ds-cat" onClick={() => open('discover')}><i className="ds-cat-img" style={{ backgroundImage: `url(${b.img})`, backgroundPosition: b.pos }}/><span><strong>{u.home.banners[b.key]}</strong><small>{b.minutes} {u.min}</small></span><b className="ds-cat-go"><Play size={16}/></b></button>)}</div>
  </section>;
}

/** Same navigation and design system, with protected destinations resolving to Profile sign-in. */
export function PublicApp({ signedIn }: { signedIn: () => Promise<void> }) {
  const { locale, setLocale } = useLanguage(), x = publicHome[locale === 'my-MM' ? 'my' : 'en'], u = useTrainingLanguage().ux;
  const gameText = useGameLanguage();
  const [login, setLogin] = useState(false);
  useEffect(() => { const requested = new URLSearchParams(window.location.search).get('view'); if (requested && MEMBER_DESTINATIONS.includes(requested as View)) open(requested as View); }, []);
  function open(view: View) { try { sessionStorage.setItem(SIGN_IN_DESTINATION, view); } catch { /* optional */ } setLogin(true); window.scrollTo({ top: 0 }); }
  const navigation = [{ id: 'home', icon: Home }, { id: 'discover', icon: Dumbbell }, { id: 'journey', icon: ChartNoAxesCombined }, { id: 'me', icon: UserRound }] as const;
  return <div className="app-shell public-app"><aside className="sidebar"><Logo/><nav>{navigation.map(n => <button key={n.id} className={login ? n.id === 'me' ? 'active' : '' : n.id === 'home' ? 'active' : ''} onClick={() => n.id === 'home' ? setLogin(false) : open(n.id)}><n.icon size={20}/>{u.nav[n.id]}</button>)}</nav></aside><div className="main-column"><header className="topbar"><span className="topbar-brand"><Activity size={22}/> Mingalar Fit</span><div className="topbar-actions public-topbar-actions"><PlanBadgeButton label={x.packages} premium ariaLabel={x.prices}/><button type="button" className="icon-button" aria-label={gameText.inbox} onClick={() => open('inbox')}><Bell size={21}/></button><button className="language-switch" onClick={() => setLocale(locale === 'en' ? 'my-MM' : 'en')}>{locale === 'en' ? 'မြန်မာ' : 'English'}</button><ThemeToggle/><button className="avatar" aria-label={x.signIn} onClick={() => open('profile')}><UserRound size={22}/></button></div></header><main>{login ? <><button className="ds-link public-back" onClick={() => setLogin(false)}><ChevronRight size={16}/>{x.home}</button><AuthView signedIn={signedIn}/></> : <PublicHome open={open}/>}</main></div><nav className="mobile-nav">{navigation.map(n => <button key={n.id} className={login ? n.id === 'me' ? 'active' : '' : n.id === 'home' ? 'active' : ''} onClick={() => n.id === 'home' ? setLogin(false) : open(n.id)}><n.icon size={20}/><span>{u.nav[n.id]}</span></button>)}</nav></div>;
}
