'use client';
import { useEffect, useState } from 'react';
import { trainingApi } from '@/shared/client';

export type SectionWorkout = {
  id: string; title: { en: string; my: string }; img: string; pos: string;
  minutes: number; mode: 'auto' | 'curated'; itemCount: number; focus: string;
};

export type HomeSection = {
  id: string; slug: string; title: { en: string; my: string }; focus: string;
  todayImg: string; todayPos: string; todayMinutes: number | null;
  showOnToday: boolean; showOnWorkouts: boolean; workoutsOrder: number; todayOrder: number;
  locked: boolean; todayWorkoutId: string | null; workouts: SectionWorkout[];
  kcal: number | null; seriesCount: number; intensity: 'intense' | 'moderate';
};

function pair(value: unknown): { en: string; my: string } | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as { en?: unknown; my?: unknown };
  const en = typeof row.en === 'string' ? row.en.trim() : '';
  const my = typeof row.my === 'string' ? row.my.trim() : '';
  return en && my ? { en, my } : null;
}

function workout(value: unknown): SectionWorkout | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Partial<SectionWorkout> & { title?: unknown };
  const title = pair(row.title);
  if (!row.id || !title || !row.focus || typeof row.minutes !== 'number') return null;
  return {
    id: row.id, title, img: row.img ?? '', pos: row.pos || '50% 40%', minutes: row.minutes,
    mode: row.mode === 'curated' ? 'curated' : 'auto', itemCount: typeof row.itemCount === 'number' ? row.itemCount : 0,
    focus: row.focus,
  };
}

function section(value: unknown): HomeSection | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Partial<HomeSection> & { title?: unknown; workouts?: unknown };
  const title = pair(row.title);
  if (!row.id || !row.slug || !title || !row.focus || !Array.isArray(row.workouts)) return null;
  const workouts = row.workouts.flatMap(item => { const parsed = workout(item); return parsed ? [parsed] : []; });
  if (!workouts.length) return null;
  return {
    id: row.id, slug: row.slug, title, focus: row.focus,
    todayImg: row.todayImg ?? '', todayPos: row.todayPos || '50% 40%',
    todayMinutes: typeof row.todayMinutes === 'number' ? row.todayMinutes : null,
    showOnToday: !!row.showOnToday, showOnWorkouts: row.showOnWorkouts !== false,
    workoutsOrder: typeof row.workoutsOrder === 'number' ? row.workoutsOrder : 0,
    todayOrder: typeof row.todayOrder === 'number' ? row.todayOrder : 0,
    locked: !!row.locked, todayWorkoutId: row.todayWorkoutId ?? null, workouts,
    kcal: typeof row.kcal === 'number' ? row.kcal : null,
    seriesCount: typeof row.seriesCount === 'number' ? row.seriesCount : workouts.length,
    intensity: row.intensity === 'intense' ? 'intense' : 'moderate',
  };
}

/** Published Workouts groups and Today cards for one place. The old collections route stays for callers that still use it. */
export function useHomeSections(place: 'home' | 'gym'): HomeSection[] {
  const [sections, setSections] = useState<HomeSection[]>([]);
  useEffect(() => {
    let cancel = false;
    trainingApi<unknown>(`sections?place=${place}`).then(rows => {
      if (cancel || !Array.isArray(rows)) return;
      setSections(rows.flatMap(row => { const parsed = section(row); return parsed ? [parsed] : []; }));
    }).catch(() => {});
    return () => { cancel = true; };
  }, [place]);
  return sections;
}

export function sectionLabel(title: { en: string; my: string }, lang: 'en' | 'my') {
  return title[lang] || title.en;
}
