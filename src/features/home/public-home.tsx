'use client';
import { useEffect, useState } from 'react';
import { Clock, Flame as FlameIcon, Plus } from 'lucide-react';
import { Bell, CalendarCheck, Home, Dumbbell, ChartNoAxesCombined, UserRound, Play } from '@/shared/app-icons';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { Logo } from '@/shared/ui';
import { publicHome } from '@/locales/public-home';
import type { View } from '@/shared/app-context';
import { MEMBER_DESTINATIONS, SIGN_IN_DESTINATION, peekSignedOut, clearSignedOut } from '@/shared/member-access';
import { AuthView } from '../authentication/auth-view';
import { GuestMe, GuestSettings } from './guest-me';
import { bannerLabel } from './workout-catalog';
import { useHomeCollections } from './use-home-collections';
import { MfGauge, MfStat } from './home-view';
import { dsUi } from '@/locales/ds-ui';
import { openPlans } from '../billing/use-billing';
import { CoachCard } from './coach-card';

/** The member Home layout (owner design "Home", 2026-12-03 v3), with unavailable personal values rather than invented
 *  statistics. Every action leads to sign-in. */
export function PublicHome({ open }: { open: (view: View) => void }) {
  const { locale, t } = useLanguage(), x = publicHome[locale === 'my-MM' ? 'my' : 'en'], u = useTrainingLanguage().ux;
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'];
  const cardLang = locale === 'my-MM' ? 'my' : 'en';
  const banners = useHomeCollections('home', true);
  return <section className="ds-today mf-hc public-home">
    <header className="mf-top">
      <button type="button" className="mf-who" onClick={() => open('profile')}>
        <span className="mf-dot" aria-hidden="true"><UserRound size={18}/></span>
        <span className="mf-who-t"><strong>{ds.welcome}</strong><small>{t.brand}</small></span>
      </button>
      <div className="mf-top-act">
        <button type="button" className="mf-streak-btn" onClick={() => open('journey')} aria-label={`${ds.streak}: 0 ${ds.days}`} title={ds.streak}><FlameIcon size={26} aria-hidden="true"/><b>0</b></button>
        <button type="button" className="mf-icon-btn" onClick={() => open('inbox')} aria-label={ds.inbox} title={ds.inbox}><Bell size={18}/></button>
      </div>
    </header>
    <CoachCard title={ds.coachLine} text={x.intro} onClick={() => open('coach')}/>
    <article className="mf-plan mf-glass">
      <div className="mf-plan-top"><div className="mf-plan-t"><h2>{ds.activePlan}</h2><small>{x.plan}</small></div><MfGauge pct={0}/></div>
      <div className="mf-pstats"><MfStat value="–" label={ds.day} pct={0}/><MfStat value="–" label={ds.time} pct={0}/><MfStat value="–" label={ds.moves} pct={0}/></div>
      <button type="button" className="mf-btn mf-btn-primary" onClick={() => open('myplan')}><Play size={16} aria-hidden="true"/>{ds.openPlan}</button>
    </article>
    <div className="mf-section-hd"><h2>{ds.myHealth}</h2><button type="button" className="mf-link" onClick={() => open('water')}>{ds.viewAll}</button></div>
    <div className="mf-hrow">
      <div className="mf-ht">
        <div className="mf-ht-top"><button type="button" className="mf-ht-label" onClick={() => open('water')}>{ds.water}</button>
          <button type="button" className="mf-icon-btn" onClick={() => open('water')} aria-label={ds.addWater} title={ds.addWater}><Plus size={16}/></button></div>
        <button type="button" className="mf-ht-val" onClick={() => open('water')}><strong>–</strong><small>/ – ml</small></button>
        <span className="mf-progress" aria-hidden="true"><i style={{ width: '0%' }}/></span>
      </div>
      <button type="button" className="mf-ht" onClick={() => open('journey')}>
        <span className="mf-ht-top"><span className="mf-ht-label">{ds.streak}</span></span>
        <span className="mf-ht-val"><strong>–</strong><small>{ds.days}</small></span>
        <span className="mf-segs" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <i key={i} className="is-dot"/>)}</span>
      </button>
      <button type="button" className="mf-ht" onClick={() => open('myplan')}>
        <span className="mf-ht-top"><span className="mf-ht-label">{ds.thisWeek}</span></span>
        <span className="mf-ht-val"><strong>–</strong><small>{ds.workouts}</small></span>
        <span className="mf-segs" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <i key={i}/>)}</span>
      </button>
    </div>
    <div className="mf-section-hd"><h2>{ds.forYou} <span className="mf-count">({banners.length})</span></h2><button type="button" className="mf-link" onClick={() => open('discover')}>{ds.viewAll}</button></div>
    <div className="mf-wk-list">{banners.map(b => <button key={b.key} type="button" className="mf-wk" onClick={() => open('discover')}>
      <i className="mf-wk-img" style={{ backgroundImage: `url(${b.img})`, backgroundPosition: b.pos }} aria-hidden="true"/>
      <span className="mf-wk-chips"><span><Clock size={16} aria-hidden="true"/>{b.minutes} {ds.min}</span></span>
      <strong className="mf-wk-title">{bannerLabel(b, cardLang, u.home.banners)}</strong>
      <b className="mf-wk-play" aria-hidden="true"><Play size={18}/></b>
    </button>)}</div>
  </section>;
}

/** Same navigation and design system without the old top bar (owner 2026-12-04). Today is the public Home, Me shows the
 *  guest Me / Settings screens, and every member-only destination opens sign-in, remembering where to go afterwards. */
type Page = 'home' | 'me' | 'settings' | 'login';
export function PublicApp({ signedIn }: { signedIn: () => Promise<void> }) {
  const u = useTrainingLanguage().ux;
  const [page, setPage] = useState<Page>(() => peekSignedOut() ? 'login' : 'home'); const [from, setFrom] = useState<Page>('home');
  useEffect(() => { clearSignedOut(); }, []);
  useEffect(() => { const requested = new URLSearchParams(window.location.search).get('view'); if (requested && MEMBER_DESTINATIONS.includes(requested as View)) open(requested as View); }, []);
  const show = (p: Page) => { setPage(p); window.scrollTo({ top: 0 }); };
  function open(view: View) { try { sessionStorage.setItem(SIGN_IN_DESTINATION, view); } catch { /* optional */ } setFrom(page === 'login' ? from : page); show('login'); }
  const navigation = [{ id: 'home', icon: Home }, { id: 'myplan', icon: CalendarCheck }, { id: 'discover', icon: Dumbbell }, { id: 'journey', icon: ChartNoAxesCombined }, { id: 'me', icon: UserRound }] as const;
  const tab = (id: (typeof navigation)[number]['id']) => id === 'home' ? show('home') : id === 'me' ? show('me') : open(id);
  const active = (id: string) => (page === 'home' ? 'home' : page === 'login' ? (from === 'home' ? '' : 'me') : 'me') === id ? 'active' : '';
  return <div className={`app-shell public-app ${page === 'home' ? 'home-route' : ''} ${page === 'login' ? 'is-login' : ''}`}><aside className="sidebar"><Logo/><nav>{navigation.map(n => <button key={n.id} className={active(n.id)} onClick={() => tab(n.id)}><n.icon size={20}/>{u.nav[n.id]}</button>)}</nav></aside><div className="main-column"><main>
    {page === 'login' ? <AuthView signedIn={signedIn} close={() => show(from)}/>
      : page === 'me' ? <GuestMe signIn={() => open('me')} settings={() => show('settings')}/>
      : page === 'settings' ? <GuestSettings back={() => show('me')} signIn={() => open('me')}/>
      : <PublicHome open={open}/>}
  </main></div><nav className="mobile-nav">{navigation.map(n => <button key={n.id} className={active(n.id)} onClick={() => tab(n.id)}><n.icon size={20}/><span>{u.nav[n.id]}</span></button>)}</nav></div>;
}
