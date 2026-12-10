'use client';
import { Play } from '@/shared/app-icons';
import { useBilling, openPlans } from '../billing/use-billing';
import { LockedPanel } from '../billing/plans-sheet';
import { enabledPlaces } from '@/shared/training-modes';
import { isPremiumMove } from '@/shared/billing';
import { availableAt, hasCollectionVideo, isHomeExercise } from '@/shared/exercise-place';
import { BeeTip } from '../gamification/bee-tip';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, House, Loader2, Lock, PlayCircle, Search, Info } from 'lucide-react';
import { dsUi } from '@/locales/ds-ui';
import { localExercise, trainingApi } from '@/shared/client';
import { useApp } from '@/shared/app-context';
import { errorText, useLanguage } from '@/shared/language';
import { fill, useTrainingLanguage } from '@/shared/training-language';
import { Empty } from '@/shared/ui';
import type { Exercise } from '@/shared/types';
import { MuscleMap, MAPPED_MUSCLES } from './muscle-map';
import { ExerciseMedia } from './exercise-media';
import { homeAvailable, useLocationPref } from './exercise-guidance';
import { ExerciseLibrary } from './exercise-library';
import type { PlanDay as GeneratedDay } from '@/shared/plan';
import { trainingErrorText } from '../training/training-hub';
import { music, StartBar } from '../plan/workout-music';
import { coachLoad, coachWarn, workoutVoice, healthNote } from '@/locales/workout-voice';
import { suggestedItem, suggestWorkout } from '@/shared/suggest';
import { BeeMessage } from '../gamification/mascot';
import type { Level } from '@/shared/dose';

export function ExerciseView() {
  const { notify, exerciseId } = useApp(); const { t } = useLanguage();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { trainingApi<Exercise[]>('exercises').then(setExercises).catch(error => notify(errorText(error, t), true)).finally(() => setLoading(false)); }, []);
  const selected = exercises.find(e => e.id === exerciseId);
  if (selected) return <ExerciseDetail exercise={selected} library={exercises}/>;
  return <ExerciseLibrary exercises={exercises} loading={loading}/>;
}

// Exercise intro: video + muscles at a glance, "Try this" for the single move, and a same-muscle set with a sticky Start bar.
function ExerciseDetail({ exercise, library }: { exercise: Exercise; library: Exercise[] }) {
  const { openExercise, openWorkout, refresh, notify, data } = useApp(); const { locale, t } = useLanguage(); const tt = useTrainingLanguage();
  const v = workoutVoice[locale === 'my-MM' ? 'my' : 'en'];
  const [pref] = useLocationPref();
  const [busy, setBusy] = useState<'one' | 'set' | null>(null);
  const moveLocked = useBilling().locked('full_library') && isPremiumMove(exercise); // CMS Premium move without the full library
  const local = localExercise(exercise, locale);
  const primary = exercise.primaryMuscles ?? [], secondary = exercise.secondaryMuscles ?? [];
  const mapped = primary.some(m => MAPPED_MUSCLES.has(m));
  const name = (m: string) => tt.muscleNames[m as keyof typeof tt.muscleNames] ?? m;
  const place: 'home' | 'gym' = availableAt(exercise, pref) ? pref : pref === 'home' ? 'gym' : 'home';
  const [preview,setPreview]=useState<GeneratedDay|null>(null);
  const [previewError,setPreviewError]=useState(false);
  const level=(data.profile?.experience??'beginner') as Level;
  const harder=['beginner','intermediate','advanced'].indexOf(exercise.difficulty)>['beginner','intermediate','advanced'].indexOf(level);
  useEffect(()=>{let cancelled=false;setPreview(null);setPreviewError(false);if(moveLocked)return;
    trainingApi<GeneratedDay>('quick-plan',{focus:'all',minutes:20,location:place,exerciseId:exercise.id})
      .then(d=>{if(!cancelled)setPreview(d);}).catch(()=>{if(!cancelled){setPreview(suggestWorkout(library,{focus:'all',minutes:20,location:place,level,anchor:exercise}));setPreviewError(true);}});
    return()=>{cancelled=true;};
  },[exercise.id,place,moveLocked]);
  const doseText=(e:Exercise)=>{const i=preview?.items.find(i=>i.id===e.id);return i?`${i.sets} \u00d7 ${i.target} ${i.unit==='seconds'?tt.ux.sec:tt.ux.reps}${i.perSide?` \u00b7 ${tt.perSide}`:''}`:t.loading;};
  const set = (preview?.items??[]).map(i=>library.find(e=>e.id===i.id)).filter((e):e is Exercise=>!!e);
  const minutes = preview?.minutes??0;
  async function start(_list: Exercise[], kind: 'one' | 'set') {
    if (data.activeSession) { openWorkout(data.activeSession.id); return; }
    setBusy(kind);
    const title = (kind === 'one' ? local.name : `${v.setTitle} · ${local.name}`).split('—')[0].trim().slice(0, 100);
    try { const plan=kind==='one'?await trainingApi<GeneratedDay>('quick-plan',{focus:'all',minutes:15,location:place,exerciseId:exercise.id,single:true}).catch(()=>({items:[suggestedItem(exercise,level)]} as unknown as GeneratedDay)):preview;
      if(!plan?.items.length)throw new Error('NO_EXERCISE_MATCH');
      const s = await trainingApi<{ id: string }>('free', { name: title.length >= 2 ? title : v.setTitle, location: place, exercises: plan.items.map(i=>({exerciseId:i.id,sets:Math.min(8,i.sets*(i.perSide&&i.unit==='seconds'?2:1)),reps:i.target,restSeconds:i.rest,targetKg:i.weightKg??0,timed:i.unit==='seconds'})) }); await refresh(); openWorkout(s.id); }
    catch (e) { notify(trainingErrorText(e, t, tt)); setBusy(null); }
  }
  useEffect(() => { window.scrollTo({ top: 0 }); }, [exercise.id]);
  if (moveLocked) return <section className="exercise-detail ex-intro locked" data-exercise={exercise.canonicalId ?? exercise.id}>
    <button className="text-button back-link" onClick={() => openExercise('')}><ArrowLeft size={18}/>{tt.back}</button>
    <header className="detail-header"><span className="overline">{tt.detailTitle}</span><h1 lang={exercise.translations.some(x => x.locale === locale) ? locale : 'en'}>{local.name}</h1></header>
    <LockedPanel feature="full_library"/>
  </section>;
  return <section className="exercise-detail ex-intro" data-exercise={exercise.canonicalId ?? exercise.id}>
    <button className="text-button back-link" onClick={() => openExercise('')}><ArrowLeft size={18}/>{tt.back}</button>
    <header className="detail-header">
      <span className="overline">{tt.detailTitle}</span>
      <h1 lang={exercise.translations.some(x => x.locale === locale) ? locale : 'en'}>{local.name}</h1>
      <div className="detail-tags">
        <span>{tt.levels[exercise.difficulty as keyof typeof tt.levels] ?? exercise.difficulty}</span>
        <span>{exercise.equipment.map(item => t.equipmentLabels[item as keyof typeof t.equipmentLabels] ?? item).join(' · ')}</span>
        <span>{exercise.tracking === 'timed' ? tt.trackingTimed : tt.trackingReps}</span>
        <span className={homeAvailable(exercise) ? 'ok' : 'muted-tag'}><House size={14}/>{homeAvailable(exercise) ? tt.home : tt.gymOnlyShort}</span>
      </div>
    </header>
    <div className="detail-hero">
      <div className="panel hero-media"><ExerciseMedia exercise={exercise} autoPlay/></div>
      <aside className="panel hero-summary">
        <h2>{tt.summary}</h2>
        {mapped && <div className="summary-map"><MuscleMap primary={primary} secondary={secondary} compact label={`${tt.primary}: ${primary.map(name).join(', ')}`}/></div>}
        <div className="chip-group"><span className="chip-label">{tt.primary}</span>{primary.map(m => <span key={m} className="chip primary">{name(m)}</span>)}</div>
        {secondary.length > 0 && <div className="chip-group"><span className="chip-label">{tt.secondary}</span>{secondary.map(m => <span key={m} className="chip secondary">{name(m)}</span>)}</div>}
        <div className="summary-dose"><span className="chip-label">{tt.yourDose}</span><strong>{doseText(exercise)}</strong></div>
        {<button type="button" className="button secondary ex-try" disabled={busy !== null || !preview} onClick={() => { music.prime(); void start([exercise], 'one'); }}>{busy === 'one' ? <Loader2 className="spin" size={20}/> : <Play size={20}/>}{v.tryThis}</button>}
      </aside>
    </div>
    {(()=>{
      const h=data.profile?.screening??{},l=locale==='my-MM'?'my':'en';
      const notes=[...(h.heart||h.chestPain||h.dizziness||h.pregnancy?[healthNote[l]]:[]),...(previewError||harder?[coachWarn[l][harder?'harder':'outside']]:[]),...(place==='gym'?[coachLoad[l].pick+((preview?.items.find(x=>x.id===exercise.id)?.weightKg??0)>0?' '+coachLoad[l].suggested.replace('{kg}',String(preview!.items.find(x=>x.id===exercise.id)!.weightKg))+'.':'')]:[])];
      return notes.length?<aside className="ds-note" role="note"><Info size={18} aria-hidden="true"/><div><p>{notes[0]}</p>{notes.length>1&&<details className="ds-guidance"><summary>{dsUi[l].guidance}</summary>{notes.slice(1).map(note=><p key={note}>{note}</p>)}</details>}</div></aside>:null;
    })()}
    {set.length > 1 && <section className="panel ex-set" aria-label={v.setTitle}>
      <div className="ex-set-head"><h2>{v.setTitle}</h2><small>{fill(v.setHint, { n: set.length, min: minutes })}</small></div>
      <ol className="ex-set-list">{set.map(e => <li key={e.id}><button type="button" className={e.id === exercise.id ? 'current' : ''} onClick={() => { if (e.id !== exercise.id) openExercise(e.id); }}>
        <span className="ex-set-thumb" style={e.thumbnailUrl ? { backgroundImage: `url(${e.thumbnailUrl})` } : undefined}>{!e.thumbnailUrl && <MuscleMap primary={e.primaryMuscles ?? []} secondary={[]} compact/>}</span>
        <span className="ex-set-text"><strong>{localExercise(e, locale).name.split('—')[0].trim()}</strong><small>{(e.primaryMuscles ?? []).map(name).join(' · ')}</small><small>{doseText(e)}</small></span>
        {e.id !== exercise.id && <ArrowUpRight size={18}/>}</button></li>)}</ol>
    </section>}
    {locale === 'my-MM' && <p className="translation-note">{tt.stepsProvisional}</p>}
    <StartBar disabled={!preview} label={busy === 'set' ? tt.ux.starting : data.activeSession ? tt.ux.resume : set.length > 1 ? v.startSet : tt.ux.start} busy={busy !== null} icon={busy === 'set' ? <Loader2 className="spin" size={24}/> : undefined} onStart={() => void start(set, 'set')}/>
  </section>;
}
