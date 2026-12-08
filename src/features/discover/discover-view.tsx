'use client';
import { Dumbbell, Home } from '@/shared/app-icons';
import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronLeft, Clock, Crown, Dumbbell as Weights, Lock, PlayCircle } from 'lucide-react';
import { workoutsUi } from '@/locales/workouts-ui';
import { dsUi } from '@/locales/ds-ui';
import { bannerLabel, type Area, type Banner } from '../home/workout-catalog';
import { useHomeCollections } from '../home/use-home-collections';
import { WorkoutIntro } from '../plan/workout-intro';
import { useBilling, openPlans, guardPlace } from '../billing/use-billing';
import { PremiumTag } from '../billing/plans-sheet';
import { FREE_FOCUS, isPremiumMove } from '@/shared/billing';
import type { Level } from '@/shared/dose';
import { useApp } from '@/shared/app-context';
import { localExercise, trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import type { Exercise } from '@/shared/types';
import { availableAt, hasCollectionVideo } from '@/shared/exercise-place';
import { enabledPlaces } from '@/shared/training-modes';
import { getLocation } from '../plan/plan-view';
import { groupOf, groupsOf, placeOf } from '@/shared/plan';
import { suggestWorkout } from '@/shared/suggest';
import { useHideNav } from '@/shared/hide-nav';

// Gym-beginner machines first (simple, guided path), then cables and basic free weights.
const GYM_GUIDE = ['gym-leg-press', 'gym-machine-chest-press', 'gym-lat-pulldown', 'gym-seated-cable-row', 'gym-machine-shoulder-press', 'gym-lying-leg-curl', 'gym-leg-extension',
  'gym-lying-leg-curl-machine', 'gym-hip-adduction', 'gym-seated-calf-raise', 'gym-assisted-pullup', 'gym-pec-deck', 'gym-smith-squat', 'gym-hack-squat', 'gym-triceps-pushdown', 'gym-cable-biceps-curl', 'core-163', 'gym-cable-crossover'];

type View = { k: 'main' } | { k: 'area'; a: Area } | { k: 'muscle'; g: (typeof MUSCLE_ORDER)[number] };
type PickedWorkout = { focus: string; minutes: number; title: string; image: string; shuffle: number };
const MUSCLE_ORDER = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'] as const;
const WORKOUT_MINUTES = [10, 15, 20] as const;
const WORKOUT_POSTERS = ['/images/poster/full-body.webp', '/images/banners/push.webp', '/images/banners/pull.webp', '/images/banners/chest.webp', '/images/banners/upper.webp', '/images/poster/arms.webp', '/images/poster/legs.webp', '/images/poster/core.webp', '/images/banners/cardio.webp'];
// Muscle groups each workout trains, for the card subtitle (stretch and cardio have their own line)
const FOCUS_GROUPS: Record<string, ('chest' | 'back' | 'legs' | 'arms' | 'core' | 'shoulders')[]> = { all: ['legs', 'chest', 'back', 'core'], upperCore: ['chest', 'shoulders', 'core'], push: ['chest', 'shoulders', 'arms'], pull: ['back', 'arms'],
  chest: ['chest'], back: ['back'], shoulders: ['shoulders'], arms: ['arms'], legs: ['legs'], core: ['core'] };

export function DiscoverView() {
  const { data, go, openExercise } = useApp(); const { locale } = useLanguage(); const tt = useTrainingLanguage(); const u = tt.ux;
  const [library, setLibrary] = useState<Exercise[]>([]); const [gym, setGym] = useState(false); const [place, setPlace] = useState<'home' | 'gym'>(()=>getLocation(data.profile?.trainingLocation, data.trainingModes));
  const [view, setView] = useState<View>({ k: 'main' });
  useEffect(() => { trainingApi<Exercise[]>('exercises').then(setLibrary).catch(() => {}); }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); document.querySelector('.main-column')?.scrollTo?.({ top: 0 }); }, [view]); // each page opens at its top
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'], wu = workoutsUi[locale === 'my-MM' ? 'my' : 'en'];
  const premium = useBilling(), gymLocked = premium.locked('gym'), groupLocked = (focus: string) => premium.locked('workout_groups') && !FREE_FOCUS.includes(focus);
  useEffect(() => { if (place === 'gym' && gymLocked) setPlace('home'); }, [place, gymLocked]); // a locked gym never stays selected
  const level = (data.profile?.experience as Level) ?? 'beginner'; const [picked, setPicked] = useState<PickedWorkout | null>(null);
  const banners = useHomeCollections(place, false);
  const name = (e: Exercise) => localExercise(e, locale).name.split('—')[0].trim();
  const moveLocked = (e: Exercise) => premium.locked('full_library') && isPremiumMove(e); // CMS: Premium move + limited library
  const card = (e: Exercise) => <button key={e.id} data-exercise={e.id} type="button" className={`media-card ${moveLocked(e) ? 'locked' : ''}`} onClick={() => moveLocked(e) ? openPlans('full_library') : openExercise(e.id)}>
    <span className="media-card-img" style={e.thumbnailUrl ? { backgroundImage: `url(${e.thumbnailUrl})` } : undefined}>{moveLocked(e) ? <span className="ds-lock-badge" aria-label="Premium"><Lock size={18}/></span> : e.videoUrl && <PlayCircle size={22}/>}<em className={`place-badge ${placeOf(e)}`}>{placeOf(e) === 'gym' ? u.placeGym : u.placeHome}</em></span>
    <span className="media-card-text"><strong>{name(e)}</strong><small>{(e.primaryMuscles ?? []).map(m => tt.muscleNames[m as keyof typeof tt.muscleNames] ?? m).join(' · ')}</small>{moveLocked(e) && <PremiumTag/>}</span></button>;
  useHideNav(gym || !!picked || view.k !== 'main');
  if (gym) {
    const machines = GYM_GUIDE.map(id => library.find(e => e.id === id)).filter((e): e is Exercise => !!e && availableAt(e,'gym') && hasCollectionVideo(e));
    return <section className="discover-view">
      <button type="button" className="text-button back-link" onClick={() => setGym(false)}><ArrowLeft size={16}/>{u.back}</button>
      <div className="page-heading"><span className="overline"><Dumbbell size={14}/> {u.gymGuide}</span><h1>{u.gymTitle}</h1><p>{u.gymIntro}</p></div>
      <section className="panel gym-tips"><h2>{u.firstVisit}</h2><ol>{u.gymTips.map(tip => <li key={tip}>{tip}</li>)}</ol></section>
      <button type="button" className="button primary big-start" onClick={async () => { await trainingApi('program', { program: 'gym_beginner' }); try { localStorage.setItem('mingalar-location', 'gym'); } catch { /* optional */ } go('home'); }}>{u.startGymProgram}</button>
      <h2 className="section-title">{u.machines}</h2><p className="muted small">{u.machinesHint}</p>
      <div className="media-grid">{machines.map(card)}</div>
    </section>;
  }
  if (picked) return <WorkoutIntro focus={picked.focus} minutes={picked.minutes} title={picked.title} image={picked.image} location={place} shuffle={picked.shuffle} startIntensity="medium" back={() => setPicked(null)}/>;
  const inPlace = library.filter(e => availableAt(e,place) && hasCollectionVideo(e));
  const groups = (['chest', 'back', 'legs', 'arms', 'core', 'shoulders'] as const).filter(g => inPlace.some(e => groupsOf(e).includes(g)));
  const area = (a: Area) => banners.filter(b => b.area === a);
  // One card per workout (owner 2026-12-05: no repeated cards that only differ in minutes); the length is chosen on the
  // workout screen. Areas with several workouts scroll sideways and get View all.
  const cardsFor = (a: Area): Banner[] => area(a);
  const lvl = tt.levels[level];
  const sub = (b: Banner) => b.focus === 'stretch' ? wu.stretch : b.focus === 'cardio' ? wu.cardio : (FOCUS_GROUPS[b.focus] ?? []).map(g => u.groupNames[g]).join(' · ');
  // The subtitle names the muscles; it is left out when the title already names them all ("Chest · Shoulders · Core")
  const titleOf = (b: Banner) => bannerLabel(b, locale === 'my-MM' ? 'my' : 'en', u.home.banners);
  const subFor = (b: Banner) => { const title = titleOf(b).toLocaleLowerCase(), gs = FOCUS_GROUPS[b.focus] ?? [];
    return gs.length && gs.every(g => title.includes(u.groupNames[g].toLocaleLowerCase())) ? '' : sub(b); };
  const qCard = (b: Banner, wide = false) => { const locked = groupLocked(b.focus);
    return <button key={`${b.key}-${b.minutes}`} type="button" className={`mf-qc ${wide ? 'is-wide' : ''} ${locked ? 'locked' : ''}`} onClick={() => locked ? openPlans('workout_groups') : setPicked({ focus: b.focus, minutes: b.minutes, title: titleOf(b), image: b.img, shuffle: 0 })}>
      <i className="mf-qc-img" style={{ backgroundImage: `url(${b.img})`, backgroundPosition: b.pos }} aria-hidden="true"/>
      {locked && <span className="mf-qc-chips"><span className="mf-qc-lock mf-crown-badge"><Crown size={12} aria-hidden="true"/>Premium</span></span>}
      <span className="mf-qc-tx"><strong>{titleOf(b)}</strong>{subFor(b) && <small>{subFor(b)}</small>}</span></button>; };
  const segmented = <div className="ds-segmented" role="radiogroup" aria-label={u.placeHome + ' / ' + u.placeGym}>{enabledPlaces(data.trainingModes).map(p => <button key={p} type="button" role="radio" aria-checked={place === p} className={place === p ? 'on' : ''} onClick={() => guardPlace(gymLocked, q => { setPlace(q); try{localStorage.setItem('mingalar-location',q);}catch{/* optional */} })(p)}>{p === 'home' ? <Home size={18} aria-hidden="true"/> : <Dumbbell size={18} aria-hidden="true"/>}{p === 'home' ? u.placeHome : u.placeGym}{p === 'gym' && gymLocked && <Crown size={14} className="mf-place-lock" aria-label="Premium"/>}</button>)}</div>;
  const backBtn = (to: View) => <button type="button" className="mf-wk-back" aria-label={wu.back} onClick={() => setView(to)}><ChevronLeft size={24} aria-hidden="true"/></button>;
  if (view.k === 'area') { // design "View all": what the group trains, for which level and place, then wide cards
    const a = view.a, cards = cardsFor(a);
    const line = [...new Set(cards.map(sub))].join(' · '), lvlPart = a === 'stretch' ? '' : `${wu.forLevel.replace('{l}', lvl)} · `;
    return <section className="ds-workouts mf-wk3">
      <header className="mf-wk-hd">{backBtn({ k: 'main' })}<h1>{ds.areas[a]}</h1></header>
      <p className="mf-wk-sub">{line} · {lvlPart}{place === 'gym' ? u.placeGym : u.placeHome}</p>
      <div className="mf-qc-list">{cards.map(b => qCard(b, true))}</div>
    </section>;
  }
  // Muscle sections stay. Each one is a sideways row of real quick workouts: minutes and exercise
  // counts come from the same suggestion the workout screen starts from. Arms stays hidden when
  // the place does not have enough of its own moves. View all stays a muscle-group list.
  const ownCount = (g: (typeof MUSCLE_ORDER)[number]) => inPlace.filter(e => groupOf(e) === g).length;
  const sections = MUSCLE_ORDER.filter(g => groups.includes(g) && ownCount(g) >= 2);
  const poster = (g: (typeof MUSCLE_ORDER)[number], n: number) => WORKOUT_POSTERS[(MUSCLE_ORDER.indexOf(g) * 3 + n) % WORKOUT_POSTERS.length];
  const muscleCard = (g: (typeof MUSCLE_ORDER)[number], n: number, wide = false) => {
    const minutes = WORKOUT_MINUTES[n];
    const count = library.length ? suggestWorkout(library, { focus: g, minutes, location: place, level }).items.length : 0;
    const title = wu.workoutName.replace('{group}', u.groupNames[g]).replace('{n}', String(n + 1));
    const locked = groupLocked(g);
    const image = poster(g, n);
    return <button key={n} type="button" className={`mf-qc ${wide ? 'is-wide' : ''} ${locked ? 'locked' : ''}`} onClick={() => locked ? openPlans('workout_groups') : setPicked({ focus: g, minutes, title, image, shuffle: n })}>
      <i className="mf-qc-img" style={{ backgroundImage: `url(${image})` }} aria-hidden="true"/>
      <span className="mf-qc-chips">{locked ? <span className="mf-qc-lock mf-crown-badge"><Crown size={12} aria-hidden="true"/>Premium</span> : <>
        <span><Clock size={12} aria-hidden="true"/>{minutes} {u.min}</span>
        {count > 0 && <span><Weights size={12} aria-hidden="true"/>{wu.count.replace('{n}', String(count))}</span>}
      </>}</span>
      <span className="mf-qc-tx"><strong>{title}</strong><small>{u.groupNames[g]}</small></span>
    </button>;
  };
  if (view.k === 'muscle') {
    const g = view.g;
    return <section className="ds-workouts mf-wk3">
      <header className="mf-wk-hd">{backBtn({ k: 'main' })}<h1>{u.groupNames[g]}</h1></header>
      <div className="mf-qc-list">{[0, 1, 2].map(n => muscleCard(g, n, true))}</div>
    </section>;
  }
  return <section className="ds-workouts mf-wk3">
    <header className="mf-wk-hd"><h1>{ds.workoutsTitle}</h1></header>
    {segmented}
    {sections.map(g => <section key={g} className="mf-area" aria-labelledby={`muscle-${g}`}>
      <div className="mf-lh"><h2 id={`muscle-${g}`}>{u.groupNames[g]}</h2><button type="button" className="mf-wk-all" onClick={() => setView({ k: 'muscle', g })}>{wu.viewAll}</button></div>
      <div className="mf-qc-row">{[0, 1, 2].map(n => muscleCard(g, n))}</div>
    </section>)}
  </section>;
}
