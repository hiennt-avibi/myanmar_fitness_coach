'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, Loader2, Play, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useApp } from '@/shared/app-context';
import { localExercise, trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { useIntakeLanguage } from '@/shared/intake-language';
import type { Exercise } from '@/shared/types';
import type { PlanDay } from '@/shared/plan';
import { getLocation } from './plan-view';
import {playbackSource,prefersLightVideo} from '@/shared/video-source';
import { StartBar } from './workout-music';
import { setRest } from '@/shared/workout-timing';
import { NextVideo } from './next-video';
import { trainingErrorText } from '../training/training-hub';
import { prepareWorkoutAudio } from './workout-audio';
import { suggestWorkout } from '@/shared/suggest';
import { coachLoad, coachWarn, lengthPick, healthNote, freeChoice } from '@/locales/workout-voice';
import { BeeMessage } from '../gamification/mascot';
import type { Level } from '@/shared/dose';

export function WorkoutIntro({ focus, minutes, title, image, back }: { focus: string; minutes: number; title: string; image: string; back: () => void }) {
  const { data, openWorkout, notify, refresh } = useApp(), { locale, t } = useLanguage(), tt = useTrainingLanguage(), u = useIntakeLanguage();
  const [day, setDay] = useState<(PlanDay & {seconds:number;picker?:'llm'|'rules';planOverlap?:boolean})|null>(null), [library, setLibrary] = useState<Exercise[]>([]);
  const LENGTHS=[15,20,30] as const;const pickLen=(m:number)=>LENGTHS.reduce((a,b)=>Math.abs(b-m)<Math.abs(a-m)?b:a);
  const [mins, setMins] = useState<number>(()=>pickLen(data.profile?.sessionMinutes ?? minutes)), [longer, setLonger] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(false), [selected, setSelected] = useState<string|null>(null), [warn, setWarn] = useState(false);
  const location = getLocation(data.profile?.trainingLocation);
  // free-workout choices: intensity, and "Change moves" (up to 5 per banner visit; the moves just shown go to the back)
  const [intensity, setIntensity] = useState<'light'|'medium'|'hard'>('medium'), [shuffle, setShuffle] = useState(0), [exclude, setExclude] = useState<string[]>([]);
  const fc = freeChoice[locale==='my-MM'?'my':'en'];
  useEffect(()=>{if(day)void prepareWorkoutAudio(day.items.slice(0,2).map(i=>i.id),locale==='my-MM'?'my':'en');},[day,locale]);
  // Plan-rule preview first; if the plan rules leave nothing, fall back to suggested video moves with a coach note.
  useEffect(()=>{let cancelled=false;setError(false);setWarn(false);setLonger(false);setDay(null);
    const lib=trainingApi<Exercise[]>('exercises');
    lib.then(l=>{if(!cancelled)setLibrary(l);}).catch(()=>{if(!cancelled)setError(true);});
    trainingApi<PlanDay & {seconds:number;picker?:'llm'|'rules';planOverlap?:boolean}>('quick-plan',{focus,minutes:mins,location,intensity,shuffle,exclude}).then(async d=>{if(cancelled)return;
      // the plan keeps beginners short; when that is well under the chosen time, offer the full-length suggested set instead
      if(d.seconds<mins*60*0.75&&intensity!=='light'&&!shuffle){try{const l=await lib;if(cancelled)return;const s=suggestWorkout(l,{focus,minutes:mins,location,level:(data.profile?.experience??'beginner') as Level});if(s.items.length&&s.seconds>d.seconds){setDay(s);setLonger(true);return;}}catch{/* keep plan day */}}
      setDay(d);})
      .catch(async()=>{try{const l=await lib;if(cancelled)return;const s=suggestWorkout(l,{focus,minutes:mins,location,level:(data.profile?.experience??'beginner') as Level});if(s.items.length){setDay(s);setWarn(true);}else setError(true);}catch{if(!cancelled)setError(true);}});
    return ()=>{cancelled=true;};
  },[focus,mins,location,intensity,shuffle]);
  async function start() {
    if (data.activeSession) { openWorkout(data.activeSession.id); return; }
    if (!day || busy) return; setBusy(true);
    try {const s = await trainingApi<{id:string}>('free',{name:title,location,exercises:day.items.map(i=>({exerciseId:i.id,sets:Math.min(8,i.sets*(i.perSide&&i.unit==='seconds'?2:1)),reps:i.target,restSeconds:i.rest,targetKg:i.weightKg??0,timed:i.unit==='seconds'}))});await refresh();openWorkout(s.id);}
    catch(e) {notify(trainingErrorText(e,t,tt));setBusy(false);}
  }
  return <section className="workout-intro">
    {day?.items.slice(0,2).map(i=><NextVideo key={i.id} src={playbackSource(library.find(e=>e.id===i.id)?.videoUrl,prefersLightVideo())}/>)}
    <button className="icon-button" aria-label={tt.ux.back} onClick={back}><ArrowLeft size={26}/></button>
    <div className="wi-hero" style={{backgroundImage:`url(${image})`}}><h1>{title}</h1></div>
    <div className="wi-length" role="radiogroup" aria-label={lengthPick[locale==='my-MM'?'my':'en'].label}>{LENGTHS.map(m=><button key={m} type="button" role="radio" aria-checked={mins===m} className={mins===m?'on':''} onClick={()=>setMins(m)}><strong>{m}</strong><small>{tt.ux.min}</small></button>)}</div>
    <div className="wi-length wi-intensity" role="radiogroup" aria-label={fc.level}>{(['light','medium','hard'] as const).map(k=><button key={k} type="button" role="radio" aria-checked={intensity===k} className={intensity===k?'on':''} onClick={()=>setIntensity(k)}><strong>{fc[k]}</strong></button>)}</div>
    {error ? <p className="explain-box" role="alert">{u.noMatch}</p> : !day ? <div className="sk sk-card"/> : <>
      {longer && !warn && <div className="coach-warn" role="note"><BeeMessage state="pointing" size={56} text={lengthPick[locale==='my-MM'?'my':'en'].longer}/></div>}
      {(()=>{const h=data.profile?.screening??{};return h.heart||h.chestPain||h.dizziness||h.pregnancy;})() && <div className="coach-warn health" role="note"><BeeMessage state="pointing" size={56} text={healthNote[locale==='my-MM'?'my':'en']}/></div>}
      {!warn && day.items.some(i=>{const e=library.find(x=>x.id===i.id);return !!e&&['beginner','intermediate','advanced'].indexOf(e.difficulty)>['beginner','intermediate','advanced'].indexOf(data.profile?.experience??'beginner');}) && <div className="coach-warn" role="note"><BeeMessage state="pointing" size={56} text={coachWarn[locale==='my-MM'?'my':'en'].outside}/></div>}
      {warn && <div className="coach-warn" role="note"><BeeMessage state="pointing" size={56} text={coachWarn[locale==='my-MM'?'my':'en'].outside}/></div>}
      <div className="wi-meta"><span><Clock size={20}/>{location==='gym'?'~':''}{Math.ceil(day.seconds/60)} {tt.ux.min}</span><span>{day.items.length} {tt.ux.exercises}</span><span>{tt[location]}</span><span>{[...new Set(day.items.flatMap(i=>library.find(e=>e.id===i.id)?.primaryMuscles??[]))].slice(0,3).map(m=>tt.muscleNames[m as keyof typeof tt.muscleNames]??m).join(' \u00b7 ')}</span></div>
      {location==='gym' && <div className="coach-warn" role="note"><BeeMessage state="pointing" size={56} text={coachLoad[locale==='my-MM'?'my':'en'].pick}/></div>}
      {!warn && !longer && day.minutes < minutes-2 && <p className="muted">{u.budgetHint}</p>}
      {day.planOverlap && <div className="coach-warn" role="note"><BeeMessage state="pointing" size={56} text={fc.planOverlap}/></div>}
      <div className="wi-shuffle"><Button type="button" variant="outline" disabled={shuffle>=5} onClick={()=>{setExclude(day.items.map(i=>i.id));setShuffle(s=>s+1);}}><RefreshCw size={18}/>{shuffle>=5?fc.shuffleDone:fc.shuffle}</Button>{day.picker==='llm'&&<small className="muted">{fc.ai}</small>}</div>
      <ol className="wi-exercises">{day.items.map(i=>{const e=library.find(e=>e.id===i.id);if(!e)return null;return <li key={i.id}>
        <button className="wi-row" aria-expanded={selected===i.id} onClick={()=>setSelected(selected===i.id?null:i.id)}><img src={e.thumbnailUrl??image} alt=""/><span><strong>{localExercise(e,locale).name.split('—')[0]}</strong><small>{i.sets} × {i.target} {i.unit==='seconds'?tt.ux.sec:tt.ux.reps}{i.perSide?` · ${u.left} / ${u.right}`:''}</small><small>{u.rest} {i.unit==='reps'?Math.min(120,Math.max(45,Math.round(i.rest))):setRest(i.rest)}s</small>{(i.weightKg??0)>0&&<small className="load-hint">{coachLoad[locale==='my-MM'?'my':'en'].suggested.replace('{kg}',String(i.weightKg))}</small>}</span><Play size={22}/></button>
        {selected===i.id&&e.videoUrl&&<video className="wi-video" src={playbackSource(e.videoUrl,prefersLightVideo())!} autoPlay muted loop playsInline controls/>}
      </li>;})}</ol>
      <StartBar label={busy?tt.ux.starting:data.activeSession?tt.ux.resume:tt.ux.start} busy={busy} icon={busy?<Loader2 className="spin" size={24}/>:undefined} onStart={()=>void start()}/>
    </>}
  </section>;
}
