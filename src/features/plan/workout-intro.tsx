'use client';
import { useEffect, useRef, useState } from 'react';
import { ExerciseVideoSheet } from './exercise-video-sheet';
import { ChevronLeft, ChevronRight, Crown, Info, Loader2, Repeat2, Timer } from 'lucide-react';
import { BeeAvatar } from '../gamification/mascot';
import { CreditCost } from '../billing/plans-sheet';
import { useApp } from '@/shared/app-context';
import { localExercise, trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { useIntakeLanguage } from '@/shared/intake-language';
import type { Exercise } from '@/shared/types';
import type { PlanDay } from '@/shared/plan';
import { getLocation, sessionRows } from './plan-view';
import {playbackSource,prefersLightVideo} from '@/shared/video-source';
import { StartBar } from './workout-music';
import { setRest } from '@/shared/workout-timing';
import { NextVideo } from './next-video';
import { trainingErrorText } from '../training/training-hub';
import { prepareWorkoutAudio } from './workout-audio';
import { suggestWorkout } from '@/shared/suggest';
import { coachLoad, coachWarn, lengthPick, healthNote, freeChoice, quickDetail } from '@/locales/workout-voice';
import { useBilling, openPlans } from '../billing/use-billing';
import type { Level } from '@/shared/dose';

export function WorkoutIntro({ focus, minutes, title, image, back, startIntensity, level: chosenLevel, location: selectedLocation, shuffle: openingShuffle = 0, workoutId, mode }: { level?: Level; focus: string; minutes: number; title: string; image: string; back: () => void; startIntensity?: 'light' | 'medium' | 'hard'; location?: 'home' | 'gym'; shuffle?: number; workoutId?: string; mode?: 'auto' | 'curated' }) {
  const { data, openWorkout, notify, refresh } = useApp(), { locale, t } = useLanguage(), tt = useTrainingLanguage(), u = useIntakeLanguage();
  const [day, setDay] = useState<(PlanDay & {seconds:number;picker?:'llm'|'rules';planOverlap?:boolean;moreLocked?:number;mode?:'auto'|'curated'})|null>(null), [library, setLibrary] = useState<Exercise[]>([]);
  const LENGTHS=[10,15,20,30] as const;const pickLen=(m:number)=>LENGTHS.reduce((a,b)=>Math.abs(b-m)<Math.abs(a-m)?b:a);
  const mins = pickLen(minutes); const [longer, setLonger] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(false), [selected, setSelected] = useState<string|null>(null), [warn, setWarn] = useState(false);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const location = selectedLocation ?? getLocation(data.profile?.trainingLocation, data.trainingModes);
  // Premium flag: Change moves and a non-zero shuffle need workout_options. A locked session stays at medium.
  const optionsLocked = useBilling().locked('workout_options');
  const intensity = optionsLocked ? 'medium' : (startIntensity ?? 'medium');
  const [shuffle, setShuffle] = useState(0), [exclude, setExclude] = useState<string[]>([]);
  const fc = freeChoice[locale==='my-MM'?'my':'en'];
  useEffect(()=>{if(optionsLocked){setShuffle(0);setExclude([]);}},[optionsLocked]);
  useEffect(()=>{if(day)void prepareWorkoutAudio(day.items.slice(0,2).map(i=>i.id),locale==='my-MM'?'my':'en');},[day,locale]);
  // Plan-rule preview first; if the plan rules leave nothing, fall back to suggested video moves with a coach note.
  useEffect(()=>{let cancelled=false;setError(false);setWarn(false);setLonger(false);setDay(null);
    const lib=trainingApi<Exercise[]>('exercises');
    lib.then(l=>{if(!cancelled)setLibrary(l);}).catch(()=>{if(!cancelled)setError(true);});
    const sendShuffle = optionsLocked ? 0 : shuffle;
    const curated = mode === 'curated';
    trainingApi<PlanDay & {seconds:number;picker?:'llm'|'rules';planOverlap?:boolean;moreLocked?:number;mode?:'auto'|'curated'}>('quick-plan',{focus,minutes:mins,location,intensity,shuffle:sendShuffle,exclude,...(workoutId?{workoutId}:{}),...(!optionsLocked && chosenLevel?{level:chosenLevel}:{})}).then(async d=>{if(cancelled)return;
      const saved = curated || d.mode === 'curated';
      if (!workoutId && optionsLocked && openingShuffle > 1 && d.items.length > 1) {
        const drop = d.items.slice(0, Math.min(openingShuffle - 1, d.items.length - 1)).map(i => i.id);
        try {
          const next = await trainingApi<typeof d>('quick-plan', { focus, minutes: mins, location, intensity: 'medium', shuffle: 0, exclude: drop });
          if (!cancelled && next.items.length) d = next;
        } catch { /* the first list still stands */ }
      }
      // A saved workout keeps the server list, including the position offset that separates Workout 1/2/3.
      // Without a workout id, a plan that is well under the chosen time still offers the full-length suggested set.
      if(!workoutId&&!saved&&focus!=='stretch'&&d.seconds<mins*60*0.75&&intensity!=='light'&&!shuffle){try{const l=await lib;if(cancelled)return;const s=suggestWorkout(l,{focus,minutes:mins,location,level:(chosenLevel??data.profile?.experience??'beginner') as Level});if(s.items.length&&s.seconds>d.seconds){setDay(s);setLonger(s.seconds>(data.profile?.sessionMinutes??mins)*60);return;}}catch{/* keep plan day */}}
      setDay(d);})
      .catch(async()=>{if(focus==='stretch'||curated||workoutId){if(!cancelled)setError(true);return;}try{const l=await lib;if(cancelled)return;const s=suggestWorkout(l,{focus,minutes:mins,location,level:(chosenLevel??data.profile?.experience??'beginner') as Level});if(s.items.length){setDay(s);setWarn(true);}else setError(true);}catch{if(!cancelled)setError(true);}});
    return ()=>{cancelled=true;};
  },[focus,mins,location,intensity,shuffle,chosenLevel,optionsLocked,openingShuffle,workoutId,mode]);
  async function start() {
    if (data.activeSession) { openWorkout(data.activeSession.id); return; }
    if (!day || busy) return; setBusy(true);
    try {const s = await trainingApi<{id:string}>('free',{name:title,location,exercises:sessionRows(day.items)});await refresh();openWorkout(s.id);}
    catch(e) {notify(trainingErrorText(e,t,tt));setBusy(false);}
  }
  const L = locale==='my-MM'?'my':'en', qd = quickDetail[L];
  const levelKey = (chosenLevel ?? data.profile?.experience ?? 'beginner') as Level;
  return <section className="workout-intro mf-qw">
    {day?.items.slice(0,2).map(i=><NextVideo key={i.id} src={playbackSource(library.find(e=>e.id===i.id)?.videoUrl,prefersLightVideo())}/>)}
    <div className="mf-qw-hero" style={{backgroundImage:`url(${image})`}}>
      <button type="button" className="mf-qw-back" aria-label={tt.ux.back} onClick={back}><ChevronLeft size={26}/></button>
      <div className="mf-qw-head"><h1>{title}</h1><p>{qd.quick} · {tt.levels[levelKey] ?? levelKey}</p></div>
    </div>
    <p className="mf-qw-lead">{qd.forLevel}</p>
    {error ? <p className="explain-box" role="alert">{u.noMatch}</p> : !day ? (shuffle>0 ? <div className="mf-qw-arranging" role="status"><BeeAvatar mood="happy" size={40} label="" thinking/><span>{qd.arranging}</span></div> : <div className="sk sk-card"/>) : <>
      {(()=>{
        // DESIGN.md: at most one note per screen. Priority: health > trained in plan today > above your level > gym weight tip > longer session
        const h=data.profile?.screening??{}, order=['beginner','intermediate','advanced'];
        const above=warn||day.items.some(i=>{const e=library.find(x=>x.id===i.id);return !!e&&order.indexOf(e.difficulty)>order.indexOf(data.profile?.experience??'beginner');});
        const note=(h.heart||h.chestPain||h.dizziness||h.pregnancy)?healthNote[L]:day.planOverlap?fc.planOverlap:above?coachWarn[L].outside:location==='gym'?coachLoad[L].pick:longer?lengthPick[L].longer:null;
        return note?<p className="ds-note" role="note"><Info size={18} aria-hidden="true"/><span>{note}</span></p>:null;})()}
      <div className="mf-qw-chips"><span>~{Math.ceil(day.seconds/60)} {tt.ux.min}</span><span>{day.items.length} {tt.ux.exercises}</span><span>{tt[location]}</span></div>
      {!warn && !longer && mode !== 'curated' && day.mode !== 'curated' && day.minutes < minutes-2 && <p className="mf-qw-lead">{u.budgetHint}</p>}
      <ol className="mf-qw-list" key={shuffle}>{day.items.map((i,n)=>{const e=library.find(e=>e.id===i.id);if(!e)return null;return <li key={i.id} style={{'--i':n} as React.CSSProperties}>
        <button type="button" className="mf-qw-row" ref={el => { rowRefs.current[i.id] = el; }} aria-haspopup="dialog" aria-expanded={selected===i.id} onClick={()=>setSelected(i.id)}>
          <span className="mf-qw-thumb"><img src={e.thumbnailUrl??image} alt=""/></span>
          <span className="mf-qw-row-tx"><strong>{n+1} · {localExercise(e,locale).name.split('—')[0].trim()}</strong>
            <span className="mf-qw-row-m"><span><Repeat2 size={14} aria-hidden="true"/>{i.sets} × {i.target}{i.unit==='seconds'?` ${tt.ux.sec}`:''}</span>{i.perSide&&<span>{u.left} / {u.right}</span>}<span><Timer size={14} aria-hidden="true"/>{u.rest} {i.unit==='reps'?Math.min(120,Math.max(45,Math.round(i.rest))):setRest(i.rest)}s</span></span>
            {(i.weightKg??0)>0&&<small className="load-hint">{coachLoad[L].suggested.replace('{kg}',String(i.weightKg))}</small>}</span>
          <b className="mf-qw-go" aria-hidden="true"><ChevronRight size={18}/></b></button>
      </li>;})}</ol>
      <ExerciseVideoSheet exercise={selected ? library.find(e => e.id === selected) ?? null : null} open={!!selected} onClose={() => {
        const id = selected; setSelected(null); requestAnimationFrame(() => { if (id) rowRefs.current[id]?.focus(); });
      }}/>
      {(day.moreLocked??0)>0&&<button type="button" className="mf-qw-more" onClick={()=>openPlans('full_workout')}><Crown size={18} aria-hidden="true"/><span>{qd.more.replace('{n}',String(day.moreLocked))}</span><em>Premium</em><ChevronRight size={18} aria-hidden="true"/></button>}
      {focus!=='stretch'&&mode!=='curated'&&day.mode!=='curated'&&<div className="mf-qw-shuffle"><button type="button" disabled={shuffle>=5} onClick={()=>{if(optionsLocked){openPlans('workout_options');return;}setExclude(day.items.map(i=>i.id));setShuffle(s=>s+1);}}><BeeAvatar mood="happy" size={24} label=""/>{shuffle>=5?fc.shuffleDone:fc.shuffle}{optionsLocked&&<Crown size={16} aria-label="Premium" className="mf-qw-crown"/>}</button>{!optionsLocked&&shuffle<5&&<CreditCost action="workout_pick"/>}{day.picker==='llm'&&<small>{fc.ai}</small>}</div>}
      <StartBar label={busy?tt.ux.starting:data.activeSession?tt.ux.resume:tt.ux.start} busy={busy} icon={busy?<Loader2 className="spin" size={22}/>:undefined} onStart={()=>void start()}/>
    </>}
  </section>;
}
