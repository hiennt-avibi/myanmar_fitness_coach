'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronDown, ChevronRight, Lock, Search } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useApp } from '@/shared/app-context';
import { localExercise } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { enabledPlaces } from '@/shared/training-modes';
import { isPremiumMove } from '@/shared/billing';
import { availableAt, hasCollectionVideo } from '@/shared/exercise-place';
import type { Exercise } from '@/shared/types';
import { libraryUi, type LibraryArea } from '@/locales/library-ui';
import { guardPlace, openPlans, useBilling } from '../billing/use-billing';
import { useLocationPref } from './exercise-guidance';
import { MuscleMap } from './muscle-map';
import { track } from '@/shared/analytics';
import { ExerciseVideoSheet } from '../plan/exercise-video-sheet';

/** The Workouts magnifier opens search directly (DEV-WRK-04); Close then returns to Workouts. */
export const SEARCH_FROM_WORKOUTS = 'mingalar-lib-search';

// Exercise library (reference demo 8766: workoutsLib, searchEx, libEmpty): Home/Gym, muscle chips, count + level filter,
// rows with a thumbnail and "Level · Muscle · Equipment", first six rows then "See all". Real catalog and place rules only.
const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
type Level = typeof LEVELS[number];
type LevelFilter = 'mine' | 'all' | Level;
const AREAS: LibraryArea[] = ['all', 'chest', 'back', 'legs', 'core', 'shoulders', 'glutes', 'arms', 'mobility'];
const AREA_MUSCLES: Record<Exclude<LibraryArea, 'all' | 'mobility'>, string[]> = {
  chest: ['chest'], back: ['upper-back', 'lower-back', 'trapezius'], legs: ['quadriceps', 'hamstring', 'calves', 'adductor', 'abductors', 'left-soleus', 'right-soleus'],
  core: ['abs', 'obliques'], shoulders: ['front-deltoids', 'back-deltoids'], glutes: ['gluteal'], arms: ['biceps', 'triceps', 'forearm'],
};
const isMobility = (e: Exercise) => (Array.isArray(e.tags) ? e.tags : []).some(tag => /stretch|mobility|warm/i.test(String(tag)));
export const areaOf = (e: Exercise): LibraryArea | null => {
  const primary = e.primaryMuscles ?? [];
  for (const area of Object.keys(AREA_MUSCLES) as (keyof typeof AREA_MUSCLES)[]) if (primary.some(m => AREA_MUSCLES[area].includes(m))) return area;
  return isMobility(e) ? 'mobility' : null;
};
const inArea = (e: Exercise, area: LibraryArea) => area === 'all' || (area === 'mobility' ? isMobility(e) : (e.primaryMuscles ?? []).some(m => AREA_MUSCLES[area].includes(m)));
const rank = (level: string) => Math.max(0, LEVELS.indexOf(level as Level));
const thumbOf = (e: Exercise) => e.thumbnailUrl || e.steps?.find(s => s.image)?.image || null;

export function ExerciseLibrary({ exercises, loading }: { exercises: Exercise[]; loading: boolean }) {
  const { data, go } = useApp(); const { locale, t } = useLanguage(); const tt = useTrainingLanguage();
  const u = libraryUi[locale === 'my-MM' ? 'my' : 'en'];
  const billing = useBilling(), libraryLocked = billing.locked('full_library'), gymLocked = billing.locked('gym');
  const [place, setPlace] = useLocationPref();
  const [area, setArea] = useState<LibraryArea>('all'), [levelFilter, setLevelFilter] = useState<LevelFilter>('mine');
  const [draft, setDraft] = useState<LevelFilter>('mine'), [sheet, setSheet] = useState(false), [expanded, setExpanded] = useState(false);
  const [fromWorkouts] = useState(() => { try { return sessionStorage.getItem(SEARCH_FROM_WORKOUTS) === '1'; } catch { return false; } });
  useEffect(() => { try { sessionStorage.removeItem(SEARCH_FROM_WORKOUTS); } catch { /* optional */ } }, []);
  const [searching, setSearching] = useState(fromWorkouts), [query, setQuery] = useState(''), [video, setVideo] = useState<Exercise | null>(null);
  const mine = (LEVELS.includes(data.profile?.experience as Level) ? data.profile?.experience : 'beginner') as Level;
  const equipmentLabel = (k: string) => t.equipmentLabels[k as keyof typeof t.equipmentLabels] ?? k;
  const pool = useMemo(() => exercises.filter(e => availableAt(e, place) && hasCollectionVideo(e)), [exercises, place]);
  // Focus-area tiles (searchEx): a round photo taken from the first exercise of that area that has a thumbnail.
  const areaImage = (a: LibraryArea) => { const hit = pool.find(e => inArea(e, a) && thumbOf(e)); return hit ? thumbOf(hit) : null; };
  const areaHas = useMemo(() => new Set(pool.flatMap(e => AREAS.filter(a => a !== 'all' && inArea(e, a)))), [pool]);
  const levelOk = (e: Exercise) => levelFilter === 'all' || (levelFilter === 'mine' ? rank(e.difficulty) <= rank(mine) : e.difficulty === levelFilter);
  const list = pool.filter(e => inArea(e, area) && levelOk(e));
  const levelLabel = (v: LevelFilter) => v === 'mine' ? u.levelMine.replace('{l}', u.levels[mine]) : v === 'all' ? u.levelAll : u.levels[v];
  const meta = (e: Exercise) => {
    const a = areaOf(e);
    return [u.levels[e.difficulty as Level] ?? e.difficulty, a ? u.areas[a] : '', equipmentLabel(e.equipment[0] ?? 'body weight')].filter(Boolean).join(' · ')
      + (rank(e.difficulty) > rank(mine) ? ` · ${u.aboveLevel}` : '');
  };
  const open = (e: Exercise) => { if (libraryLocked && isPremiumMove(e)) { openPlans('full_library'); return; } track({ name: 'exercise_opened' }); setVideo(e); };
  const row = (e: Exercise) => {
    const locked = libraryLocked && isPremiumMove(e), image = thumbOf(e);
    return <li key={e.id}><button type="button" className={`mf-lib-row ${locked ? 'locked' : ''}`} onClick={() => open(e)} data-exercise={e.canonicalId ?? e.id}>
      <span className="mf-lib-thumb" aria-hidden="true">{image ? <img src={image} alt="" loading="lazy" decoding="async"/> : <MuscleMap primary={e.primaryMuscles ?? []} secondary={e.secondaryMuscles ?? []} compact/>}</span>
      <span className="mf-lib-tx"><strong>{localExercise(e, locale).name}</strong><small>{meta(e)}</small></span>
      {locked ? <Lock size={16} aria-label="Premium"/> : <ChevronRight size={18} aria-hidden="true"/>}
    </button></li>;
  };
  const places = enabledPlaces(data.trainingModes);
  const pick = guardPlace(gymLocked, setPlace);
  const segmented = places.length > 1 && <div className="ds-segmented" role="radiogroup" aria-label={`${tt.home} / ${tt.gym}`}>{places.map(p =>
    <button key={p} type="button" role="radio" aria-checked={place === p} className={place === p ? 'on' : ''} onClick={() => pick(p)}>{tt[p]}</button>)}</div>;

  if (searching) {
    const q = query.trim().toLowerCase();
    const hits = q ? pool.filter(e => { const a = areaOf(e); return `${e.name} ${localExercise(e, locale).name} ${(a ? u.areas[a] : '')} ${e.equipment.map(equipmentLabel).join(' ')}`.toLowerCase().includes(q); }) : [];
    const equipmentChips = [...new Set(pool.flatMap(e => e.equipment))];
    return <section className="ds-workouts mf-wk3 mf-lib mf-lib-search">
      <form className="mf-lib-find" role="search" onSubmit={e => e.preventDefault()}>
        <label className="mf-lib-input"><Search size={18} aria-hidden="true"/><input autoFocus type="search" value={query} placeholder={u.searchPh} aria-label={u.searchPh} onChange={e => setQuery(e.target.value)}/></label>
        <button type="button" className="mf-lib-close" onClick={() => { if (fromWorkouts) { go('discover'); return; } setSearching(false); setQuery(''); }}>{u.close}</button>
      </form>
      {!q ? <>
        <h2 className="mf-lib-h">{u.focusAreas}</h2>
        <div className="mf-lib-focus">{AREAS.filter(a => a !== 'all' && areaHas.has(a)).map(a => { const src = areaImage(a); return <button key={a} type="button" className="mf-lib-fa" onClick={() => setQuery(u.areas[a])}><span className="mf-lib-fa-img" aria-hidden="true">{src && <img src={src} alt="" loading="lazy" decoding="async"/>}</span>{u.areas[a]}</button>; })}</div>
        <h2 className="mf-lib-h">{u.equipment}</h2>
        <div className="mf-lib-chips mf-lib-wrap">{equipmentChips.map(k => <button key={k} type="button" className="mf-lib-chip" onClick={() => setQuery(equipmentLabel(k))}>{equipmentLabel(k)}</button>)}</div>
      </> : hits.length ? <ul className="mf-lib-list">{hits.map(e => row(e))}</ul>
        : <div className="mf-lib-empty" role="status"><strong>{u.noSearch}</strong><p>{u.noSearchHint}</p><button type="button" className="mf-lib-link" onClick={() => setQuery('')}>{u.clearSearch}</button></div>}
      <ExerciseVideoSheet exercise={video} open={!!video} onClose={() => setVideo(null)}/>
    </section>;
  }

  const shown = expanded ? list : list.slice(0, 6);
  const filtered = area !== 'all' || levelFilter !== 'mine';
  return <section className="ds-workouts mf-wk3 mf-lib">
    <header className="mf-lib-hd">
      <button type="button" className="mf-lib-ico" aria-label={u.back} onClick={() => go('discover')}><ChevronLeft size={26}/></button>
      <h1>{u.title}</h1>
      <button type="button" className="mf-lib-ico" aria-label={u.searchOpen} onClick={() => setSearching(true)}><Search size={22}/></button>
    </header>
    {segmented}
    <div className="mf-lib-chips mf-lib-areas" role="group" aria-label={u.focusAreas}>{AREAS.filter(a => a === 'all' || areaHas.has(a)).map(a =>
      <button key={a} type="button" className={`mf-lib-chip ${area === a ? 'on' : ''}`} aria-pressed={area === a} onClick={() => { setArea(a); setExpanded(false); }}>{u.areas[a]}</button>)}</div>
    <div className="mf-lib-bar"><span>{list.length === 1 ? u.count1 : u.count.replace('{n}', String(list.length))}</span>
      <button type="button" className="mf-lib-level" aria-haspopup="dialog" onClick={() => { setDraft(levelFilter); setSheet(true); }}>{levelLabel(levelFilter)}<ChevronDown size={16} aria-hidden="true"/></button></div>
    {loading ? <p className="mf-lib-note" role="status">{t.loading}</p>
      : list.length ? <>
        <ul className="mf-lib-list">{shown.map(e => row(e))}</ul>
        {!expanded && list.length > shown.length && <button type="button" className="mf-lib-link mf-lib-all" onClick={() => setExpanded(true)}>{u.seeAll.replace('{n}', String(list.length))}</button>}
      </> : <div className="mf-lib-empty" role="status"><p>{u.noResults}</p>{filtered && <button type="button" className="mf-lib-link" onClick={() => { setArea('all'); setLevelFilter('mine'); }}>{u.clearFilters}</button>}</div>}
    <Sheet open={sheet} onOpenChange={setSheet}>
      <SheetContent side="bottom" showCloseButton={false} className="mf-qw-sheet mf-lib-sheet" aria-describedby={undefined}>
        <i className="mf-qw-grab" aria-hidden="true"/>
        <SheetTitle className="mf-qw-sheet-t">{u.filters}</SheetTitle>
        <p className="mf-lib-sheet-h">{u.level}</p>
        <div className="mf-lib-chips mf-lib-wrap" role="group" aria-label={u.level}>{(['mine', 'all', ...LEVELS] as LevelFilter[]).map(v =>
          <button key={v} type="button" className={`mf-lib-chip ${draft === v ? 'on' : ''}`} aria-pressed={draft === v} onClick={() => setDraft(v)}>{levelLabel(v)}</button>)}</div>
        <button type="button" className="mf-qw-apply" onClick={() => { setLevelFilter(draft); setExpanded(false); setSheet(false); }}>{u.apply}</button>
      </SheetContent>
    </Sheet>
    <ExerciseVideoSheet exercise={video} open={!!video} onClose={() => setVideo(null)}/>
  </section>;
}
