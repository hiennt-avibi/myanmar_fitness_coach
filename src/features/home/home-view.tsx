'use client';
import { Play } from '@/shared/app-icons';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bell, ChevronRight, Crown, Flame as FlameIcon, Lock, Plus, UserRound } from 'lucide-react';
import { useCountUp } from '@/shared/use-count-up';
import { useApp } from '@/shared/app-context';
import { trainingApi } from '@/shared/client';
import { cheers, homeToday, planLock } from '@/locales/workout-voice';
import { CelebrateBurst } from '../gamification/celebrate';
import { buzz } from '@/shared/wake-lock';
import { warmVideos } from '@/shared/video-warm';
import { WaterGlass } from './water-glass';
import type { Exercise } from '@/shared/types';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { PLAN_POSTER } from '../plan/plan-poster';
import { getLocation, type Plan } from '../plan/plan-view';
import { useBilling, openPlans } from '../billing/use-billing';
import { useBillingCoachLine } from '../billing/billing-notice';
import { PremiumTag } from '../billing/plans-sheet';
import { CoachCard } from './coach-card';
import { HomeGame } from './home-game';
import { plansUi } from '@/locales/plans-ui';
import { setJourneyIntent } from '@/shared/journey-intent';

// Today (DESIGN.md v2, design-system/pages/today.md): greeting + coach line, plan hero, today's numbers, picks rail.
// Workouts for you reads published sections that show on Today. The old collection cards stay on the public home.
import { sectionLabel, useHomeSections, type HomeSection } from './use-home-sections';
import { SectionWorkouts, todayGroupLocked } from '../workouts/section-workouts';
import { dsUi } from '@/locales/ds-ui';

export function HomeView() {
  const { data, go, openWorkout } = useApp(); const { t, locale } = useLanguage(); const w = homeToday[locale === 'my-MM' ? 'my' : 'en'];
  const premium = useBilling();
  const [water, setWater] = useState<{ totalMl: number; targetMl: number } | null>(null), [adding, setAdding] = useState(false), [cheer, setCheer] = useState<'water' | 'week' | 'streak' | null>(null);
  const splashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(splashTimer.current), []);
  useEffect(() => { trainingApi<{ totalMl: number; targetMl: number }>('water').then(setWater).catch(() => {}); }, []);
  async function addWater() { setAdding(true); try { const before = water; const w2 = await trainingApi<{ totalMl: number; targetMl: number }>('water', { ml: 250 }); setWater(w2); setSplash(true); clearTimeout(splashTimer.current); splashTimer.current = setTimeout(() => setSplash(false), 700); buzz(20); if (before && before.totalMl < before.targetMl && w2.totalMl >= w2.targetMl) setCheer('water'); } catch { /* keeps last value */ } finally { setAdding(false); } }
  // Coach nudges about water when intake is behind the pace for this time of day (Asia/Yangon, 7:00-21:00).
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: data.profile?.timezone ?? 'Asia/Yangon' }).format(new Date()));
  const waterLow = !!water && hour >= 10 && water.totalMl < water.targetMl * Math.min(1, (hour - 7) / 14) * 0.6;
  const waterPct = water ? Math.min(100, Math.round(water.totalMl / Math.max(1, water.targetMl) * 100)) : 0; const tt = useTrainingLanguage(); const u = tt.ux, h = u.home;
  const [openSection, setOpenSection] = useState<HomeSection | null>(null);
  const todayScroll = useRef<{ y: number; column: number } | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => { trainingApi<Plan>(`plan?location=${getLocation(data.profile?.trainingLocation, data.trainingModes)}`).then(setPlan).catch(() => {}); }, []);
  // Plan known -> prepare its videos in the background (next day first, then the rest of the week).
  useEffect(() => { if (!plan) return; trainingApi<Exercise[]>('exercises').then(lib => { const url = (id: string) => lib.find(e => e.id === id)?.videoUrl; const first = plan.days.find(d => d.day === plan.current); warmVideos([...(first?.items ?? []), ...plan.days.flatMap(d => d.items)].map(i => url(i.id))); }).catch(() => {}); }, [plan]);
  const who = plan?.nickname || data.user.name.split(' ')[0];
  const next = plan?.days.find(d => d.day === plan.current) ?? null;
  const title = (split: string) => u.splits[split as keyof typeof u.splits] ?? split;
  const planLine = data.activeSession ? h.coachResume : next ? h.coachToday.replace('{title}', title(next.split)).replace('{min}', String(next.minutes)) : plan ? u.coachWeekDone : h.coachLoading;
  const missedLine = !data.activeSession && (plan?.missed ?? 0) > 0 ? planLock[locale === 'my-MM' ? 'my' : 'en'].missed.replace('{n}', String(plan!.missed)).replace('{d}', String(plan!.current)) : null;
  // package ended / no credits / package ending: the coach says it first and the line opens the plans page
  const billingLine = useBillingCoachLine()?.text ?? null;
  const coachLocked = premium.locked('ai_coach'); // Premium flag: the coach opens for packages that include it
  const line = billingLine ? billingLine : missedLine ? missedLine : !data.activeSession && waterLow ? w.waterLow.replace('{ml}', String(water!.totalMl)) : planLine;
  // Free (coach locked): only the water reminder, nothing else; Premium: every live message (package, missed day, water, plan)
  const coachText = coachLocked ? (!data.activeSession && waterLow && water ? w.waterLow.replace('{ml}', String(water.totalMl)) : null) : line;
  // week milestone: celebrate once when every plan day of this week is done
  useEffect(() => { if (!plan || !plan.total || plan.completed < plan.total) return; const key = `mf-cheer-week:${plan.program}:${plan.week}`; try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* optional */ } setCheer('week'); }, [plan]);
  // streak milestone: celebrate when the streak grew since this device last saw it (never on the very first visit)
  useEffect(() => { const n = data.stats.streak, key = `mf-streak-seen:${data.user.id}`; try { const seen = localStorage.getItem(key); localStorage.setItem(key, String(n)); if (seen !== null && n > Number(seen) && n > 0) setCheer('streak'); } catch { /* optional */ } }, [data.stats.streak]);
  const cheerText = cheers[locale === 'my-MM' ? 'my' : 'en'];
  const cheerView = cheer ? <CelebrateBurst text={cheer === 'water' ? cheerText.water : cheer === 'streak' ? cheerText.streak.replace('{n}', String(data.stats.streak)) : cheerText.week} closeLabel={cheerText.close} onClose={() => setCheer(null)}/> : null;
  // numbers count up and rings draw in (DESIGN.md section 5); hooks stay above the early return
  const waterShown = useCountUp(water?.totalMl ?? 0), streakShown = useCountUp(data.stats.streak), weekShown = useCountUp(data.stats.weekDone ?? 0);
  const [splash, setSplash] = useState(false);
  const cardLang = locale === 'my-MM' ? 'my' : 'en';
  const place = getLocation(data.profile?.trainingLocation, data.trainingModes);
  const todayCards = useHomeSections(place).filter(section => section.showOnToday && section.todayImg).sort((a, b) => a.todayOrder - b.todayOrder || a.slug.localeCompare(b.slug));
  useLayoutEffect(() => {
    if (openSection) return;
    const saved = todayScroll.current;
    if (!saved) return;
    todayScroll.current = null;
    // The phone bar's height is measured after this screen mounts, so the first
    // scroll can be clamped. Apply again once that padding is in the layout.
    const apply = () => {
      window.scrollTo({ top: saved.y });
      document.querySelector('.main-column')?.scrollTo?.({ top: saved.column });
    };
    apply();
    const frame = requestAnimationFrame(apply);
    return () => cancelAnimationFrame(frame);
  }, [openSection]);
  if (openSection) return <SectionWorkouts section={openSection} place={place} back={() => setOpenSection(null)}/>;
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'], locked = !!(plan?.lockedToday && next);
  // Owner design "Home" (2026-12-03 v3): flat dark page, photo plan card with a ring and three numbers, a row of three
  // glass health cards (water bar, streak dots, week segments) and 4:3 workout cards. Same data and actions as before.
  const weekPct = plan?.total ? Math.round(plan.completed / plan.total * 100) : 0, num = (n: number) => new Intl.NumberFormat('en-US').format(Math.round(n));
  const lit = Math.min(7, data.stats.streak);
  return <section className="ds-today mf-hc">
    <header className="mf-top">
      <button type="button" className="mf-who" onClick={() => go('me')}>
        <span className="mf-dot" aria-hidden="true"><UserRound size={18}/></span>
        <span className="mf-who-t"><strong>{ds.welcome}, {who}</strong><small>{t.brand}</small></span>
      </button>
      <div className="mf-top-act">
        {/* design: streak flame with the day count (packages stay on the coach card, Me and every Premium tag) */}
        <button type="button" className="mf-streak-btn" onClick={() => { setJourneyIntent('streak'); go('journey'); }} aria-label={`${ds.streak}: ${data.stats.streak} ${ds.days}`} title={ds.streak}><FlameIcon size={26} aria-hidden="true"/><b>{data.stats.streak}</b></button>
        <button type="button" className="mf-icon-btn" onClick={() => go('inbox')} aria-label={ds.inbox} title={ds.inbox}><Bell size={18}/></button>
      </div>
    </header>

    {/* AI coach bar under Welcome (owner request 2026-12-03): the bee as before the redesign, v3 glass style, a Premium
        crown; tapping opens the coach, or the plans sheet when the user's package does not include it. The line keeps the
        live message (package, missed day, water, today's plan). */}
    <CoachCard title={ds.coachLine} text={coachText} onClick={() => coachLocked ? openPlans('ai_coach') : go('coach')}/>

    {plan ? <article className="mf-plan mf-glass">
      <div className="mf-plan-top"><div className="mf-plan-t"><h2>{ds.activePlan}</h2><small>{u.programs[plan.program].title} · {u.week} {plan.week}{next ? ` · ${title(next.split)}` : ''}</small></div>
        <MfGauge pct={weekPct}/></div>
      {(plan.planMoves || premium.locked('ai_plan')) && <button type="button" className="ds-plan-ai" onClick={() => openPlans('ai_plan')}>{plan.planMoves ? plansUi[locale === 'my-MM' ? 'my' : 'en'].basicPlanTag(plan.planMoves) : plansUi[locale === 'my-MM' ? 'my' : 'en'].features.ai_plan}<PremiumTag/></button>}
      <div className="mf-pstats">
        <MfStat value={`${next?.day ?? plan.days.length}/${plan.days.length}`} label={ds.day} pct={weekPct}/>
        <MfStat value={next ? `${next.minutes} ${ds.min}` : '–'} label={ds.time} pct={data.activeSession ? 50 : 0}/>
        <MfStat value={next ? String(next.items.length) : '–'} label={ds.moves} pct={0}/>
      </div>
      <button type="button" className={`mf-btn ${locked ? 'mf-btn-glass' : 'mf-btn-primary'}`} onClick={() => go('myplan')}>
        {locked ? <><Lock size={16} aria-hidden="true"/>{planLock[locale === 'my-MM' ? 'my' : 'en'].badge}</> : <><Play size={16} aria-hidden="true"/>{next ? ds.openPlan : u.planSection}</>}
      </button>
    </article> : <div className="mf-plan mf-glass sk"/>}

    <div className="mf-section-hd"><h2>{ds.myHealth}</h2><button type="button" className="mf-link" onClick={() => go('water')}>{ds.viewAll}</button></div>
    <div className="mf-hrow">
      <div className={`mf-ht ${waterLow ? 'low' : ''} ${splash ? 'splash' : ''}`}>
        <div className="mf-ht-top"><button type="button" className="mf-ht-label" onClick={() => go('water')}>{ds.water}</button>
          <button type="button" className="mf-icon-btn" disabled={adding || !water} onClick={() => void addWater()} aria-label={ds.addWater} title={ds.addWater}><Plus size={16}/></button></div>
        <button type="button" className="mf-ht-val" onClick={() => go('water')}><strong>{water ? num(waterShown) : '–'}</strong><small>/ {water ? num(water.targetMl) : '–'} ml</small></button>
        <span className="mf-progress" role="img" aria-label={`${ds.water}: ${water?.totalMl ?? 0} / ${water?.targetMl ?? 0} ml`}><i style={{ width: `${waterPct}%` }}/></span>
      </div>
      <button type="button" className={`mf-ht ${cheer === 'streak' ? 'pop' : ''}`} onClick={() => go('journey')}>
        <span className="mf-ht-top"><span className="mf-ht-label">{ds.streak}</span></span>
        <span className="mf-ht-val"><strong>{Math.round(streakShown)}</strong><small>{ds.days}</small></span>
        <span className="mf-segs" role="img" aria-label={`${ds.streak}: ${data.stats.streak}`}>{Array.from({ length: 7 }, (_, i) => <i key={i} className={`is-dot ${i >= 7 - lit ? 'is-on' : ''}`}/>)}</span>
      </button>
      <button type="button" className="mf-ht" onClick={() => go('myplan')}>
        <span className="mf-ht-top"><span className="mf-ht-label">{ds.thisWeek}</span></span>
        <span className="mf-ht-val"><strong>{data.stats.weekGoal ? `${Math.round(weekShown)}/${data.stats.weekGoal}` : '–'}</strong><small>{ds.workouts}</small></span>
        <span className="mf-segs" role="img" aria-label={`${ds.thisWeek}: ${data.stats.weekDone ?? 0}/${data.stats.weekGoal ?? 0}`}>{Array.from({ length: Math.max(1, data.stats.weekGoal || 3) }, (_, i) => <i key={i} className={i < (data.stats.weekDone ?? 0) ? 'is-on' : ''}/>)}</span>
      </button>
    </div>

    <HomeGame/>

    <div className="mf-section-hd"><h2>{ds.forYou} <span className="mf-count">({todayCards.length})</span></h2><button type="button" className="mf-link" onClick={() => go('discover')}>{ds.viewAll}</button></div>
    <div className="mf-wk-list">{todayCards.map(section => {
      const isLocked = todayGroupLocked(section, premium.locked('workout_groups'));
      return <button key={section.id} type="button" className={`mf-wk ${isLocked ? 'locked' : ''}`} onClick={() => {
        if (isLocked) { openPlans('workout_groups'); return; }
        const column = document.querySelector('.main-column');
        todayScroll.current = { y: window.scrollY, column: column?.scrollTop ?? 0 };
        setOpenSection(section);
      }}>
        <i className="mf-wk-img" style={{ backgroundImage: `url(${section.todayImg})`, backgroundPosition: section.todayPos }} aria-hidden="true"/>
        <span className="mf-wk-chips">{section.kcal != null && <span><FlameIcon size={16} aria-hidden="true"/>{section.kcal} kcal</span>}{isLocked && <PremiumTag/>}</span>
        <span className="mf-wk-copy">
          <strong className="mf-wk-title">{sectionLabel(section.title, cardLang)}</strong>
          {section.seriesCount > 0 && <span className="mf-wk-sub"><span className="mf-wk-series-full">{ds.seriesWorkout.replace('{n}', String(section.seriesCount))}</span><span className="mf-wk-series-short">{ds.seriesShort.replace('{n}', String(section.seriesCount))}</span><span className={`mf-wk-lv ${section.intensity === 'intense' ? 'is-intense' : 'is-moderate'}`}>{section.intensity === 'intense' ? ds.intense : ds.moderate}</span></span>}
        </span>
        <b className="mf-wk-play" aria-hidden="true">{isLocked ? <Lock size={18}/> : <Play size={18}/>}</b>
      </button>;
    })}</div>
    {cheerView}
    <span className="sr-only">{t.loading}</span>
  </section>;
}

/** Ring with the week's completion (design "av-gauge", 64 px). */
export function MfGauge({ pct }: { pct: number }) {
  const r = 27, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return <span className="mf-gauge" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p}>
    <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r={r} className="mf-gauge-track"/><circle cx="32" cy="32" r={r} className="mf-gauge-fill" strokeDasharray={`${c * p / 100} ${c}`}/></svg>
    <span className="mf-gauge-val">{p}</span></span>;
}
export function MfStat({ value, label, pct }: { value: string; label: string; pct: number }) {
  return <div className="mf-pstat"><strong>{value}</strong><small>{label}</small><span className="mf-progress" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}/></span></div>;
}
