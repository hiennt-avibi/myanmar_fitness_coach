'use client';
import { Dumbbell, Home } from '@/shared/app-icons';
import { useEffect, useState } from 'react';
import { Clock, Crown, Dumbbell as Weights, Search } from 'lucide-react';
import { libraryUi } from '@/locales/library-ui';
import { workoutsUi } from '@/locales/workouts-ui';
import { dsUi } from '@/locales/ds-ui';
import { sectionLabel, useHomeSections, type HomeSection, type SectionWorkout } from '../home/use-home-sections';
import { WorkoutIntro } from '../plan/workout-intro';
import { SectionWorkouts, todayGroupLocked } from '../workouts/section-workouts';
import { useBilling, openPlans, guardPlace } from '../billing/use-billing';
import type { Level } from '@/shared/dose';
import { useApp } from '@/shared/app-context';
import { trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import type { Exercise } from '@/shared/types';
import { enabledPlaces } from '@/shared/training-modes';
import { getLocation } from '../plan/plan-view';
import { suggestWorkout } from '@/shared/suggest';
import { exerciseCountFor } from '@/shared/workout-length';
import { useHideNav } from '@/shared/hide-nav';

type View = { k: 'main' } | { k: 'section'; id: string };
type PickedWorkout = { focus: string; minutes: number; title: string; image: string; workoutId: string; mode: 'auto' | 'curated' };

export function DiscoverView() {
  const { data, go } = useApp(); const { locale } = useLanguage(); const tt = useTrainingLanguage(); const u = tt.ux;
  const [library, setLibrary] = useState<Exercise[]>([]); const [place, setPlace] = useState<'home' | 'gym'>(() => getLocation(data.profile?.trainingLocation, data.trainingModes));
  const [view, setView] = useState<View>({ k: 'main' });
  useEffect(() => { trainingApi<Exercise[]>('exercises').then(setLibrary).catch(() => {}); }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); document.querySelector('.main-column')?.scrollTo?.({ top: 0 }); }, [view]);
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'], wu = workoutsUi[locale === 'my-MM' ? 'my' : 'en'];
  const lang = locale === 'my-MM' ? 'my' : 'en';
  const premium = useBilling(), gymLocked = premium.locked('gym');
  useEffect(() => { if (place === 'gym' && gymLocked) setPlace('home'); }, [place, gymLocked]);
  const level = (data.profile?.experience as Level) ?? 'beginner'; const [picked, setPicked] = useState<PickedWorkout | null>(null);
  const sections = useHomeSections(place).filter(section => section.showOnWorkouts);
  useHideNav(!!picked || view.k !== 'main');
  if (picked) return <WorkoutIntro focus={picked.focus} minutes={picked.minutes} title={picked.title} image={picked.image} location={place} workoutId={picked.workoutId} mode={picked.mode} startIntensity="medium" back={() => setPicked(null)}/>;
  const locked = (section: HomeSection) => todayGroupLocked(section, premium.locked('workout_groups'));
  const countOf = (workout: SectionWorkout) => workout.mode === 'curated' ? workout.itemCount : workout.focus === 'stretch' ? exerciseCountFor(workout.minutes) : (library.length ? suggestWorkout(library, { focus: workout.focus, minutes: workout.minutes, location: place, level }).items.length : 0);
  const openWorkout = (section: HomeSection, workout: SectionWorkout) => {
    if (locked(section)) { openPlans('workout_groups'); return; }
    setPicked({ focus: workout.focus, minutes: workout.minutes, title: sectionLabel(workout.title, lang), image: workout.img, workoutId: workout.id, mode: workout.mode });
  };
  const card = (section: HomeSection, workout: SectionWorkout) => {
    const isLocked = locked(section);
    const title = sectionLabel(workout.title, lang);
    const count = countOf(workout);
    return <button key={workout.id} type="button" className={`mf-qc ${isLocked ? 'locked' : ''}`} onClick={() => openWorkout(section, workout)}>
      <i className="mf-qc-img" style={{ backgroundImage: workout.img ? `url(${workout.img})` : undefined, backgroundPosition: workout.pos }} aria-hidden="true"/>
      <span className="mf-qc-chips">{isLocked ? <span className="mf-qc-lock mf-crown-badge"><Crown size={12} aria-hidden="true"/>Premium</span> : <>
        <span><Clock size={12} aria-hidden="true"/>{workout.minutes} {u.min}</span>
        {count > 0 && <span><Weights size={12} aria-hidden="true"/>{wu.count.replace('{n}', String(count))}</span>}
      </>}</span>
      <span className="mf-qc-tx"><strong>{title}</strong></span>
    </button>;
  };
  const segmented = <div className="ds-segmented" role="radiogroup" aria-label={u.placeHome + ' / ' + u.placeGym}>{enabledPlaces(data.trainingModes).map(p => <button key={p} type="button" role="radio" aria-checked={place === p} className={place === p ? 'on' : ''} onClick={() => guardPlace(gymLocked, next => { setPlace(next); setView({ k: 'main' }); try { localStorage.setItem('mingalar-location', next); } catch { /* optional */ } })(p)}>{p === 'home' ? <Home size={18} aria-hidden="true"/> : <Dumbbell size={18} aria-hidden="true"/>}{p === 'home' ? u.placeHome : u.placeGym}{p === 'gym' && gymLocked && <Crown size={14} className="mf-place-lock" aria-label="Premium"/>}</button>)}</div>;
  if (view.k === 'section') {
    const section = sections.find(item => item.id === view.id);
    if (section) return <SectionWorkouts section={section} place={place} back={() => setView({ k: 'main' })}/>;
  }
  return <section className="ds-workouts mf-wk3">
    <header className="mf-wk-hd"><h1>{ds.workoutsTitle}</h1><button type="button" className="mf-wk-search" aria-label={libraryUi[lang].searchOpen} onClick={() => { try { sessionStorage.setItem('mingalar-lib-search', '1'); } catch { /* optional */ } go('exercises'); }}><Search size={22} aria-hidden="true"/></button></header>
    {segmented}
    {sections.map(section => <section key={section.id} className="mf-area" aria-labelledby={`section-${section.id}`}>
      <div className="mf-lh"><h2 id={`section-${section.id}`}>{sectionLabel(section.title, lang)}</h2><button type="button" className="mf-wk-all" onClick={() => setView({ k: 'section', id: section.id })}>{wu.viewAll}</button></div>
      <div className="mf-qc-row">{section.workouts.map(workout => card(section, workout))}</div>
    </section>)}
  </section>;
}
