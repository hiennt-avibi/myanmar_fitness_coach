'use client';
import { CalendarCheck, Droplet, Dumbbell, Flame, Play } from '@/shared/app-icons';
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Clock, Lock, Plus, Sparkles } from 'lucide-react';
import { useCountUp } from '@/shared/use-count-up';
import { StatRing } from './stat-ring';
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
import { WorkoutIntro } from '../plan/workout-intro';
import { PLAN_POSTER } from '../plan/plan-poster';
import { getLocation, type Plan } from '../plan/plan-view';
import { useBilling, openPlans } from '../billing/use-billing';
import { useBillingCoachLine } from '../billing/billing-notice';
import { PremiumTag } from '../billing/plans-sheet';
import { plansUi } from '@/locales/plans-ui';
import { FREE_FOCUS } from '@/shared/billing';

// Today (DESIGN.md v2, design-system/pages/today.md): greeting + coach line, plan hero, today's numbers, picks rail.
// Categories live in ./workout-catalog (shared with the Workouts tab).
import { bannersFor, type Banner } from './workout-catalog';
import { dsUi } from '@/locales/ds-ui';

export function HomeView() {
  const { data, go, openWorkout } = useApp(); const { t, locale } = useLanguage(); const w = homeToday[locale === 'my-MM' ? 'my' : 'en'];
  const premium = useBilling(), groupLocked = (focus: string) => premium.locked('workout_groups') && !FREE_FOCUS.includes(focus);
  const [water, setWater] = useState<{ totalMl: number; targetMl: number } | null>(null), [adding, setAdding] = useState(false), [cheer, setCheer] = useState<'water' | 'week' | 'streak' | null>(null);
  const splashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(splashTimer.current), []);
  useEffect(() => { trainingApi<{ totalMl: number; targetMl: number }>('water').then(setWater).catch(() => {}); }, []);
  async function addWater() { setAdding(true); try { const before = water; const w2 = await trainingApi<{ totalMl: number; targetMl: number }>('water', { ml: 250 }); setWater(w2); setSplash(true); clearTimeout(splashTimer.current); splashTimer.current = setTimeout(() => setSplash(false), 700); buzz(20); if (before && before.totalMl < before.targetMl && w2.totalMl >= w2.targetMl) setCheer('water'); } catch { /* keeps last value */ } finally { setAdding(false); } }
  // Coach nudges about water when intake is behind the pace for this time of day (Asia/Yangon, 7:00-21:00).
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: data.profile?.timezone ?? 'Asia/Yangon' }).format(new Date()));
  const waterLow = !!water && hour >= 10 && water.totalMl < water.targetMl * Math.min(1, (hour - 7) / 14) * 0.6;
  const waterPct = water ? Math.min(100, Math.round(water.totalMl / Math.max(1, water.targetMl) * 100)) : 0; const tt = useTrainingLanguage(); const u = tt.ux, h = u.home;
  const [selectedWorkout, setSelectedWorkout] = useState<Banner|null>(null);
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
  const line = billingLine ? billingLine : missedLine ? missedLine : !data.activeSession && waterLow ? w.waterLow.replace('{ml}', String(water!.totalMl)) : planLine;
  const liters = (ml: number) => (ml / 1000).toFixed(1);
  // week milestone: celebrate once when every plan day of this week is done
  useEffect(() => { if (!plan || !plan.total || plan.completed < plan.total) return; const key = `mf-cheer-week:${plan.program}:${plan.week}`; try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* optional */ } setCheer('week'); }, [plan]);
  // streak milestone: celebrate when the streak grew since this device last saw it (never on the very first visit)
  useEffect(() => { const n = data.stats.streak, key = `mf-streak-seen:${data.user.id}`; try { const seen = localStorage.getItem(key); localStorage.setItem(key, String(n)); if (seen !== null && n > Number(seen) && n > 0) setCheer('streak'); } catch { /* optional */ } }, [data.stats.streak]);
  const cheerText = cheers[locale === 'my-MM' ? 'my' : 'en'];
  const cheerView = cheer ? <CelebrateBurst text={cheer === 'water' ? cheerText.water : cheer === 'streak' ? cheerText.streak.replace('{n}', String(data.stats.streak)) : cheerText.week} closeLabel={cheerText.close} onClose={() => setCheer(null)}/> : null;
  // numbers count up and rings draw in (DESIGN.md section 5); hooks stay above the early return
  const waterShown = useCountUp(water?.totalMl ?? 0), streakShown = useCountUp(data.stats.streak), weekShown = useCountUp(plan?.completed ?? 0);
  const [splash, setSplash] = useState(false);
  if (selectedWorkout) return <WorkoutIntro focus={selectedWorkout.focus} minutes={selectedWorkout.minutes} title={h.banners[selectedWorkout.key]} image={selectedWorkout.img} back={()=>setSelectedWorkout(null)}/>;
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'], locked = !!(plan?.lockedToday && next);
  // DESIGN.md v2 / design-system/pages/today.md: greeting -> plan hero -> today's numbers -> picks rail
  return <section className="ds-today">
    <button type="button" className="ds-greeting" onClick={() => billingLine ? openPlans() : data.activeSession ? openWorkout(data.activeSession.id) : go(!missedLine && waterLow ? 'water' : 'coach')}>
      <h1>{u.coachHi.replace('{name}', who)}</h1>
      <span className="ds-greeting-line"><Sparkles size={16} aria-hidden="true"/><span>{line}</span><ChevronRight size={16} aria-hidden="true"/></span>
    </button>

    {plan ? <article className="ds-plan" style={{ backgroundImage: `url(${PLAN_POSTER})` }}>
      <div className="ds-plan-body">
        <small>{u.programs[plan.program].title} · {u.week} {plan.week}</small>
        {(plan.planMoves || premium.locked('ai_plan')) && <button type="button" className="ds-plan-ai" onClick={() => openPlans('ai_plan')}>{plan.planMoves ? plansUi[locale === 'my-MM' ? 'my' : 'en'].basicPlanTag(plan.planMoves) : plansUi[locale === 'my-MM' ? 'my' : 'en'].features.ai_plan}<PremiumTag/></button>}
        <h2>{next ? `${u.day} ${next.day} · ${title(next.split)}` : u.coachWeekDone}</h2>
        {next && <span className="ds-meta"><Clock size={16} aria-hidden="true"/>{next.minutes} {u.min}<Dumbbell size={16} aria-hidden="true"/>{next.items.length} {u.exercises}</span>}
        <span className="ds-plan-progress" role="progressbar" aria-valuemin={0} aria-valuemax={plan.total} aria-valuenow={plan.completed} aria-label={`${plan.completed}/${plan.total}`}><i style={{ width: `${plan.total ? plan.completed / plan.total * 100 : 0}%` }}/></span>
        <button type="button" className={`ds-btn ${locked ? 'ds-btn-secondary' : 'ds-btn-primary'}`} onClick={() => go('myplan')}>
          {locked ? <><Lock size={18} aria-hidden="true"/>{planLock[locale === 'my-MM' ? 'my' : 'en'].badge}</> : <><Play size={18} aria-hidden="true"/>{next ? ds.openPlan : u.planSection}</>}
        </button>
      </div>
    </article> : <div className="ds-plan sk"/>}

    <h2 className="ds-section-title">{ds.today}</h2>
    <div className="ds-stats">
      <div className={`ds-stat water ${waterLow ? 'low' : ''} ${splash ? 'splash' : ''}`}>
        <button type="button" className="ds-stat-main" onClick={() => go('water')}>
          <StatRing pct={waterPct}><Droplet size={20}/></StatRing>
          <strong>{water ? liters(waterShown) : '–'}<small> / {water ? liters(water.targetMl) : '–'} L</small></strong><small>{w.water}</small>
        </button>
        <button type="button" className="ds-stat-add" disabled={adding || !water} onClick={() => void addWater()} aria-label={`${w.water} ${w.addGlass}`}><Plus size={16}/>250</button>
      </div>
      <button type="button" className={`ds-stat streak ${data.stats.streak > 0 ? 'lit' : ''} ${cheer === 'streak' ? 'pop' : ''}`} onClick={() => go('journey')}><StatRing pct={Math.min(100, data.stats.streak / 7 * 100)}><Flame size={20}/></StatRing><strong>{Math.round(streakShown)}</strong><small>{w.streak}</small></button>
      <button type="button" className="ds-stat week" onClick={() => go('myplan')}><StatRing pct={plan?.total ? plan.completed / plan.total * 100 : 0}><CalendarCheck size={20}/></StatRing><strong>{plan ? `${Math.round(weekShown)}/${plan.total}` : '–'}</strong><small>{w.week}</small></button>
    </div>

    <div className="ds-section-head"><h2 className="ds-section-title">{ds.forYou}</h2><button type="button" className="ds-link" onClick={() => go('discover')}>{ds.seeAll}<ChevronRight size={16} aria-hidden="true"/></button></div>
    <div className="ds-rail">{bannersFor(getLocation(data.profile?.trainingLocation, data.trainingModes)).slice(0, 5).map(b => <button key={b.key} type="button" className={`ds-cat ${groupLocked(b.focus) ? 'locked' : ''}`} onClick={() => groupLocked(b.focus) ? openPlans('workout_groups') : setSelectedWorkout(b)}>
      <i className="ds-cat-img" style={{ backgroundImage: `url(${b.img})`, backgroundPosition: b.pos }} aria-hidden="true"/>
      <span><strong>{h.banners[b.key]}</strong><small>{b.minutes} {u.min}</small>{groupLocked(b.focus) && <PremiumTag/>}</span>{groupLocked(b.focus) ? <b className="ds-cat-go lock" aria-hidden="true"><Lock size={16}/></b> : <b className="ds-cat-go" aria-hidden="true"><Play size={16}/></b>}</button>)}</div>
    {cheerView}
    <span className="sr-only">{t.loading}</span>
  </section>;
}
