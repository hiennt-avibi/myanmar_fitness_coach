'use client';
import { Dumbbell, Home } from '@/shared/app-icons';
import { useEffect, useState } from 'react';
import { ChevronLeft, Clock, Crown, Dumbbell as Weights } from 'lucide-react';
import { workoutsUi } from '@/locales/workouts-ui';
import { dsUi } from '@/locales/ds-ui';
import { sectionLabel, useHomeSections, type HomeSection, type SectionWorkout } from '../home/use-home-sections';
import { WorkoutIntro } from '../plan/workout-intro';
import { useBilling, openPlans, guardPlace } from '../billing/use-billing';
import { FREE_FOCUS } from '@/shared/billing';
import type { Level } from '@/shared/dose';
import { useApp } from '@/shared/app-context';
import { trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import type { Exercise } from '@/shared/types';
import { enabledPlaces } from '@/shared/training-modes';
import { getLocation } from '../plan/plan-view';
import { suggestWorkout } from '@/shared/suggest';
import { useHideNav } from '@/shared/hide-nav';

type View = { k: 'main' } | { k: 'section'; id: string };
type PickedWorkout = { focus: string; minutes: number; title: string; image: string; workoutId: string; mode: 'auto' | 'curated' };

export function DiscoverView() {
  const { data } = useApp(); const { locale } = useLanguage(); const tt = useTrainingLanguage(); const u = tt.ux;
  const [library, setLibrary] = useState<Exercise[]>([]); const [place, setPlace] = useState<'home' | 'gym'>(() => getLocation(data.profile?.trainingLocation, data.trainingModes));
  const [view, setView] = useState<View>({ k: 'main' });
  useEffect(() => { trainingApi<Exercise[]>('exercises').then(setLibrary).catch(() => {}); }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); document.querySelector('.main-column')?.scrollTo?.({ top: 0 }); }, [view]);
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'], wu = workoutsUi[locale === 'my-MM' ? 'my' : 'en'];
  const lang = locale === 'my-MM' ? 'my' : 'en';
  const premium = useBilling(), gymLocked = premium.locked('gym'), groupLocked = (focus: string) => premium.locked('workout_groups') && !FREE_FOCUS.includes(focus);
  useEffect(() => { if (place === 'gym' && gymLocked) setPlace('home'); }, [place, gymLocked]);
  const level = (data.profile?.experience as Level) ?? 'beginner'; const [picked, setPicked] = useState<PickedWorkout | null>(null);
  const sections = useHomeSections(place).filter(section => section.showOnWorkouts);
  useHideNav(!!picked || view.k !== 'main');
  if (picked) return <WorkoutIntro focus={picked.focus} minutes={picked.minutes} title={picked.title} image={picked.image} location={place} workoutId={picked.workoutId} mode={picked.mode} startIntensity="medium" back={() => setPicked(null)}/>;
  const locked = (section: HomeSection) => section.locked || groupLocked(section.focus);
  const countOf = (workout: SectionWorkout) => workout.mode === 'curated' ? workout.itemCount : (library.length ? suggestWorkout(library, { focus: workout.focus, minutes: workout.minutes, location: place, level }).items.length : 0);
  const openWorkout = (section: HomeSection, workout: SectionWorkout) => {
    if (locked(section)) { openPlans('workout_groups'); return; }
    setPicked({ focus: workout.focus, minutes: workout.minutes, title: sectionLabel(workout.title, lang), image: workout.img, workoutId: workout.id, mode: workout.mode });
  };
  const card = (section: HomeSection, workout: SectionWorkout, wide = false) => {
    const isLocked = locked(section);
    const title = sectionLabel(workout.title, lang);
    const group = sectionLabel(section.title, lang);
    const count = countOf(workout);
    return <button key={workout.id} type="button" className={`mf-qc ${wide ? 'is-wide' : ''} ${isLocked ? 'locked' : ''}`} onClick={() => openWorkout(section, workout)}>
      <i className="mf-qc-img" style={{ backgroundImage: workout.img ? `url(${workout.img})` : undefined, backgroundPosition: workout.pos }} aria-hidden="true"/>
      <span className="mf-qc-chips">{isLocked ? <span className="mf-qc-lock mf-crown-badge"><Crown size={12} aria-hidden="true"/>Premium</span> : <>
        <span><Clock size={12} aria-hidden="true"/>{workout.minutes} {u.min}</span>
        {count > 0 && <span><Weights size={12} aria-hidden="true"/>{wu.count.replace('{n}', String(count))}</span>}
      </>}</span>
      <span className="mf-qc-tx"><strong>{title}</strong>{group && group !== title && <small>{group}</small>}</span>
    </button>;
  };
  const segmented = <div className="ds-segmented" role="radiogroup" aria-label={u.placeHome + ' / ' + u.placeGym}>{enabledPlaces(data.trainingModes).map(p => <button key={p} type="button" role="radio" aria-checked={place === p} className={place === p ? 'on' : ''} onClick={() => guardPlace(gymLocked, next => { setPlace(next); setView({ k: 'main' }); try { localStorage.setItem('mingalar-location', next); } catch { /* optional */ } })(p)}>{p === 'home' ? <Home size={18} aria-hidden="true"/> : <Dumbbell size={18} aria-hidden="true"/>}{p === 'home' ? u.placeHome : u.placeGym}{p === 'gym' && gymLocked && <Crown size={14} className="mf-place-lock" aria-label="Premium"/>}</button>)}</div>;
  const backBtn = <button type="button" className="mf-wk-back" aria-label={wu.back} onClick={() => setView({ k: 'main' })}><ChevronLeft size={24} aria-hidden="true"/></button>;
  if (view.k === 'section') {
    const section = sections.find(item => item.id === view.id);
    if (section) return <section className="ds-workouts mf-wk3">
      <header className="mf-wk-hd">{backBtn}<h1>{sectionLabel(section.title, lang)}</h1></header>
      <div className="mf-qc-list">{section.workouts.map(workout => card(section, workout, true))}</div>
    </section>;
  }
  return <section className="ds-workouts mf-wk3">
    <header className="mf-wk-hd"><h1>{ds.workoutsTitle}</h1></header>
    {segmented}
    {sections.map(section => <section key={section.id} className="mf-area" aria-labelledby={`section-${section.id}`}>
      <div className="mf-lh"><h2 id={`section-${section.id}`}>{sectionLabel(section.title, lang)}</h2><button type="button" className="mf-wk-all" onClick={() => setView({ k: 'section', id: section.id })}>{wu.viewAll}</button></div>
      <div className="mf-qc-row">{section.workouts.map(workout => card(section, workout))}</div>
    </section>)}
  </section>;
}
