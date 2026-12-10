'use client';
import { useEffect, useLayoutEffect, useState } from 'react';
import { ChevronLeft, Clock, Crown, Dumbbell as Weights } from 'lucide-react';
import { workoutsUi } from '@/locales/workouts-ui';
import { sectionLabel, type HomeSection, type SectionWorkout } from '../home/use-home-sections';
import { WorkoutIntro } from '../plan/workout-intro';
import { useBilling, openPlans } from '../billing/use-billing';
import { FREE_FOCUS } from '@/shared/billing';
import type { Level } from '@/shared/dose';
import { useApp } from '@/shared/app-context';
import { trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import type { Exercise } from '@/shared/types';
import { suggestWorkout } from '@/shared/suggest';
import { exerciseCountFor } from '@/shared/workout-length';
import { useHideNav } from '@/shared/hide-nav';

type PickedWorkout = { focus: string; minutes: number; title: string; image: string; workoutId: string; mode: 'auto' | 'curated' };

/** Same Premium rule as the Workouts cards: the section flag, or a locked group that is not a free focus. */
export function todayGroupLocked(section: { locked: boolean; focus: string }, groupsPremiumLocked: boolean) {
  return section.locked || (groupsPremiumLocked && !FREE_FOCUS.includes(section.focus));
}

function scrollToTop() {
  window.scrollTo({ top: 0 });
  document.querySelector('.main-column')?.scrollTo?.({ top: 0 });
}

/** Vertical list of one group's workouts. Used by Workouts "View all" and by a Today group card. */
export function SectionWorkouts({ section, place, back }: { section: HomeSection; place: 'home' | 'gym'; back: () => void }) {
  const { data } = useApp();
  const { locale } = useLanguage();
  const tt = useTrainingLanguage();
  const u = tt.ux;
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [picked, setPicked] = useState<PickedWorkout | null>(null);
  useEffect(() => { trainingApi<Exercise[]>('exercises').then(setLibrary).catch(() => {}); }, []);
  useLayoutEffect(() => { scrollToTop(); }, [picked]);
  useHideNav(true);
  const lang = locale === 'my-MM' ? 'my' : 'en';
  const wu = workoutsUi[lang];
  const locked = todayGroupLocked(section, useBilling().locked('workout_groups'));
  const level = (data.profile?.experience as Level) ?? 'beginner';
  const countOf = (workout: SectionWorkout) => workout.mode === 'curated' ? workout.itemCount : workout.focus === 'stretch' ? exerciseCountFor(workout.minutes) : (library.length ? suggestWorkout(library, { focus: workout.focus, minutes: workout.minutes, location: place, level }).items.length : 0);
  const openWorkout = (workout: SectionWorkout) => {
    if (locked) { openPlans('workout_groups'); return; }
    setPicked({ focus: workout.focus, minutes: workout.minutes, title: sectionLabel(workout.title, lang), image: workout.img, workoutId: workout.id, mode: workout.mode });
  };
  if (picked) return <WorkoutIntro focus={picked.focus} minutes={picked.minutes} title={picked.title} image={picked.image} location={place} workoutId={picked.workoutId} mode={picked.mode} startIntensity="medium" back={() => setPicked(null)}/>;
  return <section className="ds-workouts mf-wk3">
    <header className="mf-wk-hd">
      <button type="button" className="mf-wk-back" aria-label={wu.back} onClick={back}><ChevronLeft size={24} aria-hidden="true"/></button>
      <h1>{sectionLabel(section.title, lang)}</h1>
    </header>
    <div className="mf-qc-list">{section.workouts.map(workout => {
      const title = sectionLabel(workout.title, lang);
      const count = countOf(workout);
      return <button key={workout.id} type="button" className={`mf-qc is-wide ${locked ? 'locked' : ''}`} onClick={() => openWorkout(workout)}>
        <i className="mf-qc-img" style={{ backgroundImage: workout.img ? `url(${workout.img})` : undefined, backgroundPosition: workout.pos }} aria-hidden="true"/>
        <span className="mf-qc-chips">{locked ? <span className="mf-qc-lock mf-crown-badge"><Crown size={12} aria-hidden="true"/>Premium</span> : <>
          <span><Clock size={12} aria-hidden="true"/>{workout.minutes} {u.min}</span>
          {count > 0 && <span><Weights size={12} aria-hidden="true"/>{wu.count.replace('{n}', String(count))}</span>}
        </>}</span>
        <span className="mf-qc-tx"><strong>{title}</strong></span>
      </button>;
    })}</div>
  </section>;
}
