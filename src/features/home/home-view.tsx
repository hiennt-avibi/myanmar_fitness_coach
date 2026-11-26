'use client';
import { useEffect, useState } from 'react';
import { CalendarCheck, ChevronRight, Clock, Dumbbell, Flame, Lock, Play, Plus } from 'lucide-react';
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
import { BeeAvatar } from '../gamification/mascot';
import { WorkoutIntro } from '../plan/workout-intro';
import { PLAN_POSTER } from '../plan/plan-poster';
import { getLocation, type Plan } from '../plan/plan-view';

// Home = AI coach, My plan, a light "today" strip (water, streak, week), then workout banners (public/images/banners).
// "Workouts for you": combined groups (push / pull) and every single muscle group, each title naming the muscles worked.
// Gym has machines/cables for every group. Home is body weight only: there are no pulling, arm or shoulder strength
// moves without equipment yet (owner will film them): home offers chest + shoulders + core, legs, core and cardio.
// The moves inside change every day and moves done in the last 7 days come later (server quick-plan).
type Banner = { key: 'all' | 'push' | 'pull' | 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'cardio' | 'upperCore'; img: string; focus: string; minutes: number; pos: string };
const B = '/images/banners/';
const GYM_BANNERS: Banner[] = [
  { key: 'all', img: B + 'fullbody.webp', focus: 'all', minutes: 20, pos: '50% 40%' },
  { key: 'push', img: B + 'push.webp', focus: 'push', minutes: 20, pos: '55% 40%' },
  { key: 'pull', img: B + 'pull.webp', focus: 'pull', minutes: 20, pos: '60% 40%' },
  { key: 'chest', img: B + 'chest.webp', focus: 'chest', minutes: 15, pos: '45% 40%' },
  { key: 'back', img: B + 'upper.webp', focus: 'back', minutes: 15, pos: '50% 30%' },
  { key: 'shoulders', img: B + 'push.webp', focus: 'shoulders', minutes: 15, pos: '62% 30%' },
  { key: 'arms', img: B + 'arms.webp', focus: 'arms', minutes: 15, pos: '40% 35%' },
  { key: 'legs', img: B + 'jump.webp', focus: 'legs', minutes: 20, pos: '82% 40%' },
  { key: 'core', img: B + 'core.webp', focus: 'core', minutes: 15, pos: '62% 50%' },
  { key: 'cardio', img: B + 'cardio.webp', focus: 'cardio', minutes: 15, pos: '50% 35%' },
];
const HOME_BANNERS: Banner[] = [
  { key: 'all', img: B + 'fullbody.webp', focus: 'all', minutes: 20, pos: '50% 40%' },
  { key: 'upperCore', img: B + 'push.webp', focus: 'upperCore', minutes: 15, pos: '55% 40%' },
  { key: 'legs', img: B + 'jump.webp', focus: 'legs', minutes: 15, pos: '82% 40%' },
  { key: 'core', img: B + 'core.webp', focus: 'core', minutes: 15, pos: '62% 50%' },
  { key: 'cardio', img: B + 'cardio.webp', focus: 'cardio', minutes: 15, pos: '50% 35%' },
];

export function HomeView() {
  const { data, go } = useApp(); const { t, locale } = useLanguage(); const w = homeToday[locale === 'my-MM' ? 'my' : 'en'];
  const [water, setWater] = useState<{ totalMl: number; targetMl: number } | null>(null), [adding, setAdding] = useState(false), [cheer, setCheer] = useState<'water' | 'week' | 'streak' | null>(null);
  useEffect(() => { trainingApi<{ totalMl: number; targetMl: number }>('water').then(setWater).catch(() => {}); }, []);
  async function addWater() { setAdding(true); try { const before = water; const w2 = await trainingApi<{ totalMl: number; targetMl: number }>('water', { ml: 250 }); setWater(w2); buzz(20); if (before && before.totalMl < before.targetMl && w2.totalMl >= w2.targetMl) setCheer('water'); } catch { /* keeps last value */ } finally { setAdding(false); } }
  // Coach nudges about water when intake is behind the pace for this time of day (Asia/Yangon, 7:00-21:00).
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: data.profile?.timezone ?? 'Asia/Yangon' }).format(new Date()));
  const waterLow = !!water && hour >= 10 && water.totalMl < water.targetMl * Math.min(1, (hour - 7) / 14) * 0.6;
  const waterPct = water ? Math.min(100, Math.round(water.totalMl / Math.max(1, water.targetMl) * 100)) : 0; const tt = useTrainingLanguage(); const u = tt.ux, h = u.home;
  const [selectedWorkout, setSelectedWorkout] = useState<Banner|null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => { trainingApi<Plan>(`plan?location=${getLocation(data.profile?.trainingLocation)}`).then(setPlan).catch(() => {}); }, []);
  // Plan known -> prepare its videos in the background (next day first, then the rest of the week).
  useEffect(() => { if (!plan) return; trainingApi<Exercise[]>('exercises').then(lib => { const url = (id: string) => lib.find(e => e.id === id)?.videoUrl; const first = plan.days.find(d => d.day === plan.current); warmVideos([...(first?.items ?? []), ...plan.days.flatMap(d => d.items)].map(i => url(i.id))); }).catch(() => {}); }, [plan]);
  const who = plan?.nickname || data.user.name.split(' ')[0];
  const next = plan?.days.find(d => d.day === plan.current) ?? null;
  const title = (split: string) => u.splits[split as keyof typeof u.splits] ?? split;
  const planLine = data.activeSession ? h.coachResume : next ? h.coachToday.replace('{title}', title(next.split)).replace('{min}', String(next.minutes)) : plan ? u.coachWeekDone : h.coachLoading;
  const missedLine = !data.activeSession && (plan?.missed ?? 0) > 0 ? planLock[locale === 'my-MM' ? 'my' : 'en'].missed.replace('{n}', String(plan!.missed)).replace('{d}', String(plan!.current)) : null;
  const line = missedLine ? missedLine : !data.activeSession && waterLow ? w.waterLow.replace('{ml}', String(water!.totalMl)) : planLine;
  const liters = (ml: number) => (ml / 1000).toFixed(1);
  // week milestone: celebrate once when every plan day of this week is done
  useEffect(() => { if (!plan || !plan.total || plan.completed < plan.total) return; const key = `mf-cheer-week:${plan.program}:${plan.week}`; try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* optional */ } setCheer('week'); }, [plan]);
  // streak milestone: celebrate when the streak grew since this device last saw it (never on the very first visit)
  useEffect(() => { const n = data.stats.streak, key = `mf-streak-seen:${data.user.id}`; try { const seen = localStorage.getItem(key); localStorage.setItem(key, String(n)); if (seen !== null && n > Number(seen) && n > 0) setCheer('streak'); } catch { /* optional */ } }, [data.stats.streak]);
  const cheerText = cheers[locale === 'my-MM' ? 'my' : 'en'];
  const cheerView = cheer ? <CelebrateBurst text={cheer === 'water' ? cheerText.water : cheer === 'streak' ? cheerText.streak.replace('{n}', String(data.stats.streak)) : cheerText.week} closeLabel={cheerText.close} onClose={() => setCheer(null)}/> : null;
  if (selectedWorkout) return <WorkoutIntro focus={selectedWorkout.focus} minutes={selectedWorkout.minutes} title={h.banners[selectedWorkout.key]} image={selectedWorkout.img} back={()=>setSelectedWorkout(null)}/>;
  return <section className="home-v2">
    <button type="button" className="hv-coach" onClick={() => go('coach')} aria-label={u.coachAsk}>
      <BeeAvatar mood="happy" size={52}/><span><strong>{u.coachHi.replace('{name}', who)}</strong><small>{line}</small></span><ChevronRight size={20}/>
    </button>

    <div className="hv-head"><h2>{u.planSection}</h2></div>
    {plan ? <button type="button" className="hv-plan" onClick={() => go('myplan')} style={{ backgroundImage: `url(${PLAN_POSTER})` }}>
      <span className="hv-plan-body">
        <small>{u.programs[plan.program].title} · {u.week} {plan.week}{plan.lockedToday && next ? <em className="hv-lock"> · {planLock[locale === 'my-MM' ? 'my' : 'en'].badge}</em> : null}</small>
        <strong>{next ? `${u.day} ${next.day} · ${title(next.split)}` : u.coachWeekDone}</strong>
        {next && <span className="hv-meta"><Clock size={14}/>{next.minutes} {u.min}<Dumbbell size={14}/>{next.items.length} {u.exercises}</span>}
        <span className="hv-progress" aria-label={`${plan.completed}/${plan.total}`}><i style={{ width: `${plan.total ? plan.completed / plan.total * 100 : 0}%` }}/></span>
      </span>
      <span className={`hv-plan-go ${plan.lockedToday && next ? 'is-locked' : ''}`}>{plan.lockedToday && next ? <Lock size={18}/> : <Play size={20}/>}</span>
    </button> : <div className="hv-plan sk"/>}

    <div className="hv-head"><h2>{w.today}</h2></div>
    <div className="hv-today">
      <div className={`hv-water ${waterLow ? 'low' : ''}`} data-fx>
        <span className="fx-bubbles" aria-hidden="true"><i/><i/><i/><i/><i/><i/></span>
        <button type="button" className="hv-water-main" onClick={() => go('water')}>
          <span className="hv-ico"><WaterGlass pct={waterPct}/></span>
          <span className="hv-water-text"><small>{w.water}</small><strong>{water ? `${liters(water.totalMl)} / ${liters(water.targetMl)} L` : '–'}</strong>
            <span className="hv-water-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={waterPct}><i style={{ width: `${waterPct}%` }}/></span></span>
        </button>
        <button type="button" className="hv-water-add" disabled={adding || !water} onClick={() => void addWater()} aria-label={`${w.water} ${w.addGlass}`}><Plus size={18}/>250</button>
      </div>
      <button type="button" className={`hv-stat streak ${cheer === 'streak' ? 'pop' : ''}`} data-fx onClick={() => go('target')}><span className="hv-ico hv-flame"><Flame size={20}/></span><strong>{data.stats.streak}</strong><small>{w.streak}</small></button>
      <button type="button" className="hv-stat week" data-fx onClick={() => go('myplan')}><span className="hv-ico"><CalendarCheck size={20}/></span><strong>{plan ? `${plan.completed}/${plan.total}` : '–'}</strong><small>{w.week}</small></button>
    </div>

    <div className="hv-head"><h2>{h.forYou}</h2></div>
    <div className="hv-banners">{(getLocation(data.profile?.trainingLocation)==='gym'?GYM_BANNERS:HOME_BANNERS).map(b => <button key={b.key} type="button" className="hv-banner" style={{ backgroundImage: `url(${b.img})`, backgroundPosition: b.pos }} onClick={() => setSelectedWorkout(b)}>
      <span><strong>{h.banners[b.key]}</strong><small>{b.minutes} {u.min}</small></span></button>)}</div>
    {cheerView}
    <span className="sr-only">{t.loading}</span>
  </section>;
}
