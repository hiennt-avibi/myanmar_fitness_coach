'use client';
import { Dumbbell, Home } from '@/shared/app-icons';
import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Clock, Crown, Dumbbell as Weights, Lock, PlayCircle, Search } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { workoutsUi } from '@/locales/workouts-ui';
import { isStretch } from '@/shared/stretch';
import { dsUi } from '@/locales/ds-ui';
import { AREAS, bannerLabel, type Area, type Banner } from '../home/workout-catalog';
import { useHomeCollections } from '../home/use-home-collections';
import { WorkoutIntro } from '../plan/workout-intro';
import { useBilling, openPlans, guardPlace } from '../billing/use-billing';
import { PremiumTag } from '../billing/plans-sheet';
import { FREE_FOCUS, isPremiumMove } from '@/shared/billing';
import type { Level } from '@/shared/dose';

// Level chip -> starting intensity of a free workout (DESIGN.md section 7)
const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
import { useApp } from '@/shared/app-context';
import { localExercise, trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import type { Exercise } from '@/shared/types';
import { BeeTip } from '../gamification/bee-tip';
import { availableAt, hasCollectionVideo } from '@/shared/exercise-place';
import { enabledPlaces } from '@/shared/training-modes';
import { getLocation } from '../plan/plan-view';
import { groupOf, groupsOf, placeOf, type MuscleGroup } from '@/shared/plan';
import { suggestWorkout } from '@/shared/suggest';

// Gym-beginner machines first (simple, guided path), then cables and basic free weights.
const GYM_GUIDE = ['gym-leg-press', 'gym-machine-chest-press', 'gym-lat-pulldown', 'gym-seated-cable-row', 'gym-machine-shoulder-press', 'gym-lying-leg-curl', 'gym-leg-extension',
  'gym-lying-leg-curl-machine', 'gym-hip-adduction', 'gym-seated-calf-raise', 'gym-assisted-pullup', 'gym-pec-deck', 'gym-smith-squat', 'gym-hack-squat', 'gym-triceps-pushdown', 'gym-cable-biceps-curl', 'core-163', 'gym-cable-crossover'];

type LibGroup = MuscleGroup | 'all' | 'mobility';
type View = { k: 'main' } | { k: 'area'; a: Area } | { k: 'muscle'; g: (typeof MUSCLE_ORDER)[number] } | { k: 'lib' } | { k: 'search' };
type PickedWorkout = { focus: string; minutes: number; title: string; image: string; shuffle: number };
const MUSCLE_ORDER = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'] as const;
const WORKOUT_MINUTES = [10, 15, 20] as const;
const WORKOUT_POSTERS = ['/images/poster/full-body.webp', '/images/banners/push.webp', '/images/banners/pull.webp', '/images/banners/chest.webp', '/images/banners/upper.webp', '/images/poster/arms.webp', '/images/poster/legs.webp', '/images/poster/core.webp', '/images/banners/cardio.webp'];
// Muscle groups each workout trains, for the card subtitle (stretch and cardio have their own line)
const FOCUS_GROUPS: Record<string, ('chest' | 'back' | 'legs' | 'arms' | 'core' | 'shoulders')[]> = { all: ['legs', 'chest', 'back', 'core'], upperCore: ['chest', 'shoulders', 'core'], push: ['chest', 'shoulders', 'arms'], pull: ['back', 'arms'],
  chest: ['chest'], back: ['back'], shoulders: ['shoulders'], arms: ['arms'], legs: ['legs'], core: ['core'] };

export function DiscoverView() {
  const { data, go, openExercise } = useApp(); const { locale, t } = useLanguage(); const tt = useTrainingLanguage(); const u = tt.ux;
  const [library, setLibrary] = useState<Exercise[]>([]); const [gym, setGym] = useState(false); const [place, setPlace] = useState<'home' | 'gym'>(()=>getLocation(data.profile?.trainingLocation, data.trainingModes)); const [group, setGroup] = useState<LibGroup>('all');
  const [loading, setLoading] = useState(true), [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState(''), [libraryLevel, setLibraryLevel] = useState('mine');
  const [showAll, setShowAll] = useState(false), [view, setView] = useState<View>({ k: 'main' }), [levelSheet, setLevelSheet] = useState(false), [draftLevel, setDraftLevel] = useState('mine');
  function loadLibrary() { setLoading(true); setLoadError(false); trainingApi<Exercise[]>('exercises').then(setLibrary).catch(() => setLoadError(true)).finally(() => setLoading(false)); }
  useEffect(() => { loadLibrary(); }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); document.querySelector('.main-column')?.scrollTo?.({ top: 0 }); }, [view]); // each page opens at its top
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'], wu = workoutsUi[locale === 'my-MM' ? 'my' : 'en'];
  const premium = useBilling(), gymLocked = premium.locked('gym'), groupLocked = (focus: string) => premium.locked('workout_groups') && !FREE_FOCUS.includes(focus);
  useEffect(() => { if (place === 'gym' && gymLocked) setPlace('home'); }, [place, gymLocked]); // a locked gym never stays selected
  const [level, setLevel] = useState<Level>(() => (data.profile?.experience as Level) ?? 'beginner'), [picked, setPicked] = useState<PickedWorkout | null>(null);
  const banners = useHomeCollections(place, false);
  const name = (e: Exercise) => localExercise(e, locale).name.split('—')[0].trim();
  const moveLocked = (e: Exercise) => premium.locked('full_library') && isPremiumMove(e); // CMS: Premium move + limited library
  const card = (e: Exercise) => <button key={e.id} data-exercise={e.id} type="button" className={`media-card ${moveLocked(e) ? 'locked' : ''}`} onClick={() => moveLocked(e) ? openPlans('full_library') : openExercise(e.id)}>
    <span className="media-card-img" style={e.thumbnailUrl ? { backgroundImage: `url(${e.thumbnailUrl})` } : undefined}>{moveLocked(e) ? <span className="ds-lock-badge" aria-label="Premium"><Lock size={18}/></span> : e.videoUrl && <PlayCircle size={22}/>}<em className={`place-badge ${placeOf(e)}`}>{placeOf(e) === 'gym' ? u.placeGym : u.placeHome}</em></span>
    <span className="media-card-text"><strong>{name(e)}</strong><small>{(e.primaryMuscles ?? []).map(m => tt.muscleNames[m as keyof typeof tt.muscleNames] ?? m).join(' · ')}</small>{moveLocked(e) && <PremiumTag/>}</span></button>;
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
  const libGroups: LibGroup[] = [...groups, ...(inPlace.some(isStretch) ? ['mobility' as const] : [])];
  const groupName = (g: LibGroup) => g === 'all' ? u.groupAll : g === 'mobility' ? wu.mobility : u.groupNames[g as keyof typeof u.groupNames] ?? g;
  const inGroup = (e: Exercise, g: LibGroup) => g === 'all' || (g === 'mobility' ? isStretch(e) : groupsOf(e).includes(g));
  const equipName = (k: string) => t.equipmentLabels[k as keyof typeof t.equipmentLabels] ?? k;
  const rank = (d: string) => Math.max(0, LEVELS.indexOf(d as Level));
  const levelOk = (e: Exercise) => libraryLevel === 'all' || (libraryLevel === 'mine' ? rank(e.difficulty) <= rank(level) : e.difficulty === libraryLevel);
  // Search matches the name in both languages, the muscle groups and the equipment (design: tapping a focus area or an equipment chip fills the box)
  const matches = (e: Exercise, raw: string) => { const q = raw.trim().toLocaleLowerCase(); if (!q) return true;
    const words = [e.name, localExercise(e, locale).name, ...groupsOf(e).map(g => groupName(g)), ...(isStretch(e) ? [wu.mobility] : []), ...e.equipment.map(equipName), ...e.equipment];
    return words.some(w => w.toLocaleLowerCase().includes(q)); };
  const videos = inPlace.filter(e => inGroup(e, group) && levelOk(e) && matches(e, search));
  const equipmentOptions = [...new Set(inPlace.flatMap(e => e.equipment))].sort();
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
  const segmented = <div className="ds-segmented" role="radiogroup" aria-label={u.placeHome + ' / ' + u.placeGym}>{enabledPlaces(data.trainingModes).map(p => <button key={p} type="button" role="radio" aria-checked={place === p} className={place === p ? 'on' : ''} onClick={() => guardPlace(gymLocked, q => { setPlace(q); try{localStorage.setItem('mingalar-location',q);}catch{/* optional */} setGroup('all'); setShowAll(false); })(p)}>{p === 'home' ? <Home size={18} aria-hidden="true"/> : <Dumbbell size={18} aria-hidden="true"/>}{p === 'home' ? u.placeHome : u.placeGym}{p === 'gym' && gymLocked && <Crown size={14} className="mf-place-lock" aria-label="Premium"/>}</button>)}</div>;
  const backBtn = (to: View) => <button type="button" className="mf-wk-back" aria-label={wu.back} onClick={() => setView(to)}><ChevronLeft size={24} aria-hidden="true"/></button>;
  const row = (e: Exercise) => { const locked = moveLocked(e), g = groupsOf(e)[0];
    const meta = [tt.levels[e.difficulty as Level] ?? e.difficulty, isStretch(e) ? wu.mobility : g ? groupName(g) : '', e.equipment[0] ? equipName(e.equipment[0]) : ''].filter(Boolean).join(' · ');
    return <button key={e.id} data-exercise={e.id} type="button" className={`mf-ex-row mf-ex-row2 ${locked ? 'locked' : ''}`} onClick={() => locked ? openPlans('full_library') : openExercise(e.id)}>
      <i className="mf-ex-thumb" style={e.thumbnailUrl ? { backgroundImage: `url(${e.thumbnailUrl})` } : undefined} aria-hidden="true">{locked && <Crown size={16}/>}</i>
      <span className="mf-ex-tx"><strong>{name(e)}</strong><small>{meta}</small></span>
      {locked ? <PremiumTag/> : <ChevronRight size={18} aria-hidden="true"/>}</button>; };
  const clearAll = () => { setSearch(''); setLibraryLevel('mine'); setGroup('all'); setShowAll(false); };
  const listBody = (items: Exercise[]) => loading ? <p className="ds-empty" role="status">{ds.loading}</p>
    : loadError ? <div className="ds-empty" role="alert"><p>{ds.loadError}</p><button type="button" className="ds-btn ds-btn-secondary" onClick={loadLibrary}>{ds.retry}</button></div>
    : !items.length ? <div className="mf-ex-empty"><p>{wu.noMatch}</p><button type="button" className="mf-see-all" onClick={clearAll}>{wu.clear}</button></div>
    : <div className="mf-ex-rows">{items.map(row)}</div>;

  if (view.k === 'search') { // design "Tìm kiếm · trong bài tập": its own page, pill box + Close, focus areas and equipment until you type
    const found = inPlace.filter(e => matches(e, search));
    const cover = (g: LibGroup) => inPlace.find(e => inGroup(e, g) && e.thumbnailUrl)?.thumbnailUrl;
    return <section className="ds-workouts mf-wk3 mf-wk-search">
      <div className="mf-wk-sbar"><label className="mf-wk-sbox"><Search size={18} aria-hidden="true"/><input autoFocus type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={wu.search} aria-label={wu.search}/></label>
        <button type="button" className="mf-wk-close" onClick={() => { setSearch(''); setView({ k: 'lib' }); }}>{wu.close}</button></div>
      {search.trim() ? <><p className="mf-wk-count" aria-live="polite">{wu.count.replace('{n}', String(found.length))}</p>{listBody(found)}</> : <>
        <section className="mf-area"><div className="mf-lh"><h2>{wu.focusAreas}</h2></div>
          <div className="mf-wk-focus">{libGroups.map(g => { const img = cover(g);
            return <button key={g} type="button" onClick={() => setSearch(groupName(g))}><i style={img ? { backgroundImage: `url(${img})` } : undefined} aria-hidden="true"/><span>{groupName(g)}</span></button>; })}</div></section>
        <section className="mf-area"><div className="mf-lh"><h2>{wu.equipment}</h2></div>
          <div className="mf-chips">{equipmentOptions.map(k => <button key={k} type="button" className="mf-chip" onClick={() => setSearch(equipName(k))}>{equipName(k)}</button>)}</div></section></>}
    </section>;
  }
  if (view.k === 'lib') { // design "Exercise library": muscle chips, count + level filter sheet, rows with a thumbnail
    const levelLabel = libraryLevel === 'mine' ? wu.upTo.replace('{l}', lvl) : libraryLevel === 'all' ? wu.allLevels : tt.levels[libraryLevel as Level];
    const levelOpts = [{ k: 'mine', l: wu.upTo.replace('{l}', lvl) }, { k: 'all', l: wu.allLevels }, ...LEVELS.map(l => ({ k: l as string, l: tt.levels[l] as string }))];
    return <section className="ds-workouts mf-wk3">
      <header className="mf-wk-hd">{backBtn({ k: 'main' })}<h1>{wu.library}</h1><button type="button" className="mf-wk-ico" aria-label={wu.search} onClick={() => setView({ k: 'search' })}><Search size={22} aria-hidden="true"/></button></header>
      {segmented}
      <div className="mf-chips mf-chips-scroll" role="radiogroup" aria-label={wu.focusAreas}>{(['all', ...libGroups] as LibGroup[]).map(g => <button key={g} type="button" role="radio" aria-checked={group === g} className={`mf-chip ${group === g ? 'on' : ''}`} onClick={() => { setGroup(g); setShowAll(false); }}>{groupName(g)}</button>)}</div>
      <div className="mf-wk-countrow"><p className="mf-wk-count" aria-live="polite">{wu.count.replace('{n}', String(videos.length))}{search.trim() ? ` · “${search.trim()}”` : ''}</p>
        <button type="button" className="mf-wk-lvl" aria-haspopup="dialog" onClick={() => { setDraftLevel(libraryLevel); setLevelSheet(true); }}>{levelLabel}<ChevronDown size={16} aria-hidden="true"/></button></div>
      {listBody(showAll ? videos : videos.slice(0, 6))}
      {!showAll && videos.length > 6 && <button type="button" className="mf-see-all" onClick={() => setShowAll(true)}>{ds.seeAllExercises} ({videos.length})</button>}
      <Sheet open={levelSheet} onOpenChange={setLevelSheet}>
        <SheetContent side="bottom" showCloseButton={false} className="mf-qw-sheet" aria-describedby={undefined}>
          <i className="mf-qw-grab" aria-hidden="true"/><SheetTitle className="mf-qw-sheet-t">{wu.filters}</SheetTitle>
          <h3 id="mf-lib-lvl">{wu.level}</h3>
          <div className="mf-wk-lvls" role="radiogroup" aria-labelledby="mf-lib-lvl">{levelOpts.map(o => <button key={o.k} type="button" role="radio" aria-checked={draftLevel === o.k} className={`mf-chip ${draftLevel === o.k ? 'on' : ''}`} onClick={() => setDraftLevel(o.k)}>{o.l}</button>)}</div>
          <button type="button" className="mf-qw-apply" onClick={() => { setLibraryLevel(draftLevel); setShowAll(false); setLevelSheet(false); }}>{wu.apply}</button>
        </SheetContent>
      </Sheet>
    </section>;
  }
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
  // the place does not have enough of its own moves. Search, the library and New-to-gym stay off this page.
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
