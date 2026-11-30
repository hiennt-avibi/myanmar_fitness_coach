'use client';
import { Dumbbell, Home, Play } from '@/shared/app-icons';
import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Check, ChevronDown, ChevronRight, ListPlus, Lock, PlayCircle, Timer, Search } from 'lucide-react';
import { dsUi } from '@/locales/ds-ui';
import { AREAS, bannersFor, type Banner } from '../home/workout-catalog';
import { WorkoutIntro } from '../plan/workout-intro';
import { useBilling, openPlans } from '../billing/use-billing';
import { PremiumTag } from '../billing/plans-sheet';
import { FREE_FOCUS, isPremiumMove } from '@/shared/billing';
import type { Level } from '@/shared/dose';

// Level chip -> starting intensity of a free workout (DESIGN.md section 7)
const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
const LEVEL_INTENSITY: Record<Level, 'light' | 'medium' | 'hard'> = { beginner: 'light', intermediate: 'medium', advanced: 'hard' };
import { useApp } from '@/shared/app-context';
import { localExercise, trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import type { Exercise } from '@/shared/types';
import { BeeTip } from '../gamification/bee-tip';
import { availableAt, hasCollectionVideo } from '@/shared/exercise-place';
import { enabledPlaces } from '@/shared/training-modes';
import { getLocation } from '../plan/plan-view';
import { groupOf, placeOf, type MuscleGroup } from '@/shared/plan';

// Gym-beginner machines first (simple, guided path), then cables and basic free weights.
const GYM_GUIDE = ['gym-leg-press', 'gym-machine-chest-press', 'gym-lat-pulldown', 'gym-seated-cable-row', 'gym-machine-shoulder-press', 'gym-lying-leg-curl', 'gym-leg-extension',
  'gym-lying-leg-curl-machine', 'gym-hip-adduction', 'gym-seated-calf-raise', 'gym-assisted-pullup', 'gym-pec-deck', 'gym-smith-squat', 'gym-hack-squat', 'gym-triceps-pushdown', 'gym-cable-biceps-curl', 'core-163', 'gym-cable-crossover'];

export function DiscoverView() {
  const { data, go, openTrain, openExercise } = useApp(); const { locale, t } = useLanguage(); const tt = useTrainingLanguage(); const u = tt.ux;
  const [library, setLibrary] = useState<Exercise[]>([]); const [gym, setGym] = useState(false); const [place, setPlace] = useState<'home' | 'gym'>(()=>getLocation(data.profile?.trainingLocation, data.trainingModes)); const [group, setGroup] = useState<MuscleGroup | 'all'>('all');
  const [loading, setLoading] = useState(true), [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState(''), [equipment, setEquipment] = useState('all'), [libraryLevel, setLibraryLevel] = useState('all');
  const [showAll, setShowAll] = useState(false);
  function loadLibrary() { setLoading(true); setLoadError(false); trainingApi<Exercise[]>('exercises').then(setLibrary).catch(() => setLoadError(true)).finally(() => setLoading(false)); }
  useEffect(() => { loadLibrary(); }, []);
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'];
  const premium = useBilling(), groupLocked = (focus: string) => premium.locked('workout_groups') && !FREE_FOCUS.includes(focus);
  const [level, setLevel] = useState<Level>(() => (data.profile?.experience as Level) ?? 'beginner'), [picked, setPicked] = useState<Banner | null>(null);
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
  if (picked) return <WorkoutIntro focus={picked.focus} minutes={picked.minutes} title={u.home.banners[picked.key]} image={picked.img} location={place} startIntensity={premium.locked('workout_options') ? 'medium' : LEVEL_INTENSITY[level]} back={() => setPicked(null)}/>;
  const inPlace = library.filter(e => availableAt(e,place) && hasCollectionVideo(e));
  const groups = (['chest', 'back', 'legs', 'arms', 'core', 'shoulders'] as const).filter(g => inPlace.some(e => groupOf(e) === g));
  const videos = inPlace.filter(e => (group === 'all' || groupOf(e) === group) && (equipment === 'all' || e.equipment.includes(equipment)) && (libraryLevel === 'all' || e.difficulty === libraryLevel) && `${e.name} ${localExercise(e, locale).name}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const equipmentOptions = [...new Set(inPlace.flatMap(e => e.equipment))].sort();
  const banners = bannersFor(place);
  // design-system/pages/workouts.md: place + level, categories by body area, quick workouts, library, tools
  return <section className="ds-workouts">
    <h1 className="ds-screen-title">{ds.workoutsTitle}</h1>
    <p className="ds-support ds-workouts-intro">{ds.easyHint}</p>
    <div className="ds-segmented" role="radiogroup" aria-label={u.placeHome + ' / ' + u.placeGym}>{enabledPlaces(data.trainingModes).map(p => <button key={p} type="button" role="radio" aria-checked={place === p} className={place === p ? 'on' : ''} onClick={() => { setPlace(p); try{localStorage.setItem('mingalar-location',p);}catch{/* optional */} setGroup('all'); setEquipment('all'); }}>{p === 'home' ? <Home size={18} aria-hidden="true"/> : <Dumbbell size={18} aria-hidden="true"/>}{p === 'home' ? u.placeHome : u.placeGym}</button>)}</div>
    <div className="ds-chips" role="radiogroup" aria-label={ds.level}>{LEVELS.map(l => <button key={l} type="button" role="radio" aria-checked={level === l} className={`ds-chip ${level === l ? 'on' : ''}`} onClick={() => setLevel(l)}>{level === l && <Check size={16} aria-hidden="true"/>}{tt.levels[l]}</button>)}</div>
    {level === 'beginner' && <p className="ds-start-hint">{ds.beginnerHint}</p>}
    {AREAS.filter(a => banners.some(b => b.area === a)).map(a => <section key={a} className="ds-area" aria-labelledby={`area-${a}`}>
      <div className="ds-section-head"><h2 id={`area-${a}`} className="ds-section-title">{ds.areas[a]}</h2>{banners.filter(b => b.area === a).length > 1 && <span className="ds-result-count">{banners.filter(b => b.area === a).length} {ds.categories}</span>}</div>
      <div className="ds-grid">{banners.filter(b => b.area === a).map(b => <button key={b.key} type="button" className={`ds-cat ${groupLocked(b.focus) ? 'locked' : ''}`} onClick={() => groupLocked(b.focus) ? openPlans('workout_groups') : setPicked(b)}><i className="ds-cat-img" style={{ backgroundImage: `url(${b.img})`, backgroundPosition: b.pos }} aria-hidden="true"/>
        <span><strong>{u.home.banners[b.key]}</strong><small>{b.minutes} {u.min} · {tt.levels[level]}</small><small>{place === 'gym' ? ds.needsEquipment : ds.bodyWeight}</small>{groupLocked(b.focus) && <PremiumTag/>}</span>{groupLocked(b.focus) ? <b className="ds-cat-go lock" aria-hidden="true"><Lock size={16}/></b> : <b className="ds-cat-go" aria-hidden="true"><Play size={16}/></b>}</button>)}</div>
    </section>)}
    <h2 className="ds-section-title">{u.quick}</h2>
    <div className="ds-quick">{[15, 20, 30].map(m => <button key={m} type="button" onClick={() => setPicked({ ...banners[0], minutes: m })}><Timer size={20} aria-hidden="true"/><strong>{m}</strong><small>{u.min}</small></button>)}</div>
    <details className="ds-disclosure ds-library-disclosure"><summary><BookOpen size={20}/><span>{ds.browse}<small>{ds.libraryHint}</small></span><ChevronDown size={18}/></summary><div className="ds-disclosure-body">
    <div className="ds-section-head"><h2 className="ds-section-title">{ds.library}</h2><span className="ds-result-count" aria-live="polite">{videos.length} {ds.results}</span></div>
    <p className="ds-support">{ds.libraryHint}</p>
    <label className="ds-search"><Search size={20} aria-hidden="true"/><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={ds.search} aria-label={ds.search}/></label>
    <div className="ds-filter-fields"><label>{ds.equipment}<select value={equipment} onChange={e => setEquipment(e.target.value)}><option value="all">{ds.anyEquipment}</option>{equipmentOptions.map(item => <option key={item} value={item}>{t.equipmentLabels[item as keyof typeof t.equipmentLabels] ?? item}</option>)}</select></label><label>{ds.level}<select value={libraryLevel} onChange={e => setLibraryLevel(e.target.value)}><option value="all">{ds.anyLevel}</option>{LEVELS.map(l => <option key={l} value={l}>{tt.levels[l]}</option>)}</select></label></div>
    <div className="ds-chips" role="group">{(['all', ...groups] as const).map(g => <button key={g} type="button" className={`ds-chip ${group === g ? 'on' : ''}`} aria-pressed={group === g} onClick={() => setGroup(g)}>{g === 'all' ? u.groupAll : u.groupNames[g]}</button>)}</div>
    {loading ? <p className="ds-empty" role="status">{ds.loading}</p> : loadError ? <div className="ds-empty" role="alert"><p>{ds.loadError}</p><button type="button" className="ds-btn ds-btn-secondary" onClick={loadLibrary}>{ds.retry}</button></div> : !videos.length ? <div className="ds-empty"><p>{ds.noResults}</p><button type="button" className="ds-link" onClick={() => { setSearch(''); setEquipment('all'); setLibraryLevel('all'); setGroup('all'); }}>{ds.reset}</button></div> : <div className="media-grid">{(showAll ? videos : videos.slice(0, 6)).map(card)}</div>}
    {!showAll && videos.length > 6 && <button type="button" className="ds-btn ds-btn-secondary ds-block" onClick={() => setShowAll(true)}>{ds.seeAllExercises} ({videos.length})</button>}
    </div></details>
    <details className="ds-disclosure ds-advanced-disclosure"><summary><ListPlus size={20}/><span>{ds.advanced}<small>{ds.advancedHint}</small></span><ChevronDown size={18}/></summary><div className="ds-disclosure-body">
    <div className="ds-list">
      {data.trainingModes?.gym !== false && <button type="button" onClick={() => setGym(true)}><span className="ds-list-ico"><Dumbbell size={20}/></span><span><strong>{u.gymTitle}</strong><small>{u.gymBannerHint}</small></span><ChevronRight size={18} aria-hidden="true"/></button>}
      <button type="button" onClick={() => openTrain({ mode: 'free', name: u.myWorkout, rows: [] })}><span className="ds-list-ico"><ListPlus size={20}/></span><span><strong>{u.buildOwn}</strong><small>{u.buildOwnHint}</small></span><ChevronRight size={18} aria-hidden="true"/></button>
      <button type="button" onClick={() => go('plans')}><span className="ds-list-ico"><BookOpen size={20}/></span><span><strong>{tt.myPlans}</strong><small>{u.savedPlansHint}</small></span><ChevronRight size={18} aria-hidden="true"/></button>
    </div>
    </div></details>
  </section>;
}
