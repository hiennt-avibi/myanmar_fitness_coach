'use client';
import { trimOf, trimProps } from '@/shared/video-trim';
import { Play } from '@/shared/app-icons';
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Crown, Info, Loader2, Lock, Repeat2, SlidersHorizontal, Timer } from 'lucide-react';
import { BeeAvatar } from '../gamification/mascot';
import { CreditCost } from '../billing/plans-sheet';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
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

export function WorkoutIntro({ focus, minutes, title, image, back, startIntensity, level: chosenLevel, location: selectedLocation }: { level?: Level; focus: string; minutes: number; title: string; image: string; back: () => void; startIntensity?: 'light' | 'medium' | 'hard'; location?: 'home' | 'gym' }) {
  const { data, openWorkout, notify, refresh } = useApp(), { locale, t } = useLanguage(), tt = useTrainingLanguage(), u = useIntakeLanguage();
  const [day, setDay] = useState<(PlanDay & {seconds:number;picker?:'llm'|'rules';planOverlap?:boolean;moreLocked?:number})|null>(null), [library, setLibrary] = useState<Exercise[]>([]);
  const LENGTHS=[10,15,20,30] as const;const pickLen=(m:number)=>LENGTHS.reduce((a,b)=>Math.abs(b-m)<Math.abs(a-m)?b:a);
  const [mins, setMins] = useState<number>(()=>pickLen(minutes)), [longer, setLonger] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(false), [selected, setSelected] = useState<string|null>(null), [warn, setWarn] = useState(false);
  const location = selectedLocation ?? getLocation(data.profile?.trainingLocation, data.trainingModes);
  // free-workout choices: intensity, and "Change moves" (up to 5 per banner visit; the moves just shown go to the back)
  const [intensity, setIntensity] = useState<'light'|'medium'|'hard'>(startIntensity ?? 'medium'), [shuffle, setShuffle] = useState(0), [exclude, setExclude] = useState<string[]>([]);
  const fc = freeChoice[locale==='my-MM'?'my':'en'];
  // Premium flag: Light/Hard and Change moves
  const optionsLocked = useBilling().locked('workout_options');
  useEffect(()=>{if(optionsLocked){setIntensity('medium');setShuffle(0);setExclude([]);}},[optionsLocked]);
  useEffect(()=>{if(day)void prepareWorkoutAudio(day.items.slice(0,2).map(i=>i.id),locale==='my-MM'?'my':'en');},[day,locale]);
  // Plan-rule preview first; if the plan rules leave nothing, fall back to suggested video moves with a coach note.
  useEffect(()=>{let cancelled=false;setError(false);setWarn(false);setLonger(false);setDay(null);
    const lib=trainingApi<Exercise[]>('exercises');
    lib.then(l=>{if(!cancelled)setLibrary(l);}).catch(()=>{if(!cancelled)setError(true);});
    trainingApi<PlanDay & {seconds:number;picker?:'llm'|'rules';planOverlap?:boolean;moreLocked?:number}>('quick-plan',{focus,minutes:mins,location,intensity,shuffle,exclude,...(chosenLevel?{level:chosenLevel}:{})}).then(async d=>{if(cancelled)return;
      // the plan keeps beginners short; when that is well under the chosen time, offer the full-length suggested set instead
      if(focus!=='stretch'&&d.seconds<mins*60*0.75&&intensity!=='light'&&!shuffle){try{const l=await lib;if(cancelled)return;const s=suggestWorkout(l,{focus,minutes:mins,location,level:(chosenLevel??data.profile?.experience??'beginner') as Level});if(s.items.length&&s.seconds>d.seconds){setDay(s);setLonger(true);return;}}catch{/* keep plan day */}}
      setDay(d);})
      .catch(async()=>{if(focus==='stretch'){if(!cancelled)setError(true);return;}try{const l=await lib;if(cancelled)return;const s=suggestWorkout(l,{focus,minutes:mins,location,level:(chosenLevel??data.profile?.experience??'beginner') as Level});if(s.items.length){setDay(s);setWarn(true);}else setError(true);}catch{if(!cancelled)setError(true);}});
    return ()=>{cancelled=true;};
  },[focus,mins,location,intensity,shuffle,chosenLevel]);
  async function start() {
    if (data.activeSession) { openWorkout(data.activeSession.id); return; }
    if (!day || busy) return; setBusy(true);
    try {const s = await trainingApi<{id:string}>('free',{name:title,location,exercises:sessionRows(day.items)});await refresh();openWorkout(s.id);}
    catch(e) {notify(trainingErrorText(e,t,tt));setBusy(false);}
  }
  // v3 design (w3/w4): duration + intensity live in one row card that opens a bottom sheet; choices apply on "Apply".
  const L = locale==='my-MM'?'my':'en', qd = quickDetail[L];
  const levelKey = (chosenLevel ?? data.profile?.experience ?? 'beginner') as Level;
  const [sheet, setSheet] = useState(false), [draftMins, setDraftMins] = useState(mins), [draftInt, setDraftInt] = useState(intensity);
  const openSheet = () => { setDraftMins(mins); setDraftInt(intensity); setSheet(true); };
  const premiumOnly = () => { setSheet(false); openPlans('workout_options'); };
  const apply = () => { setMins(draftMins); if (!optionsLocked || draftInt==='medium') setIntensity(draftInt); setSheet(false); };
  return <section className="workout-intro mf-qw">
    {day?.items.slice(0,2).map(i=><NextVideo key={i.id} src={playbackSource(library.find(e=>e.id===i.id)?.videoUrl,prefersLightVideo())}/>)}
    <div className="mf-qw-hero" style={{backgroundImage:`url(${image})`}}>
      <button type="button" className="mf-qw-back" aria-label={tt.ux.back} onClick={back}><ChevronLeft size={26}/></button>
      <div className="mf-qw-head"><h1>{title}</h1><p>{qd.quick} · {tt.levels[levelKey] ?? levelKey}</p></div>
    </div>
    <button type="button" className="mf-qw-set" aria-haspopup="dialog" onClick={openSheet}>
      <span className="mf-qw-set-ico" aria-hidden="true"><SlidersHorizontal size={20}/></span>
      <span className="mf-qw-set-tx"><small>{qd.setting}</small><strong>{mins} {tt.ux.min}{focus!=='stretch'?` · ${fc[intensity]}`:''}</strong></span>
      <em>{qd.change}<ChevronDown size={18} aria-hidden="true"/></em>
    </button>
    <p className="mf-qw-lead">{qd.forLevel}</p>
    {error ? <p className="explain-box" role="alert">{u.noMatch}</p> : !day ? (shuffle>0 ? <div className="mf-qw-arranging" role="status"><BeeAvatar mood="happy" size={40} label="" thinking/><span>{qd.arranging}</span></div> : <div className="sk sk-card"/>) : <>
      {(()=>{
        // DESIGN.md: at most one note per screen. Priority: health > trained in plan today > above your level > gym weight tip > longer session
        const h=data.profile?.screening??{}, order=['beginner','intermediate','advanced'];
        const above=warn||day.items.some(i=>{const e=library.find(x=>x.id===i.id);return !!e&&order.indexOf(e.difficulty)>order.indexOf(data.profile?.experience??'beginner');});
        const note=(h.heart||h.chestPain||h.dizziness||h.pregnancy)?healthNote[L]:day.planOverlap?fc.planOverlap:above?coachWarn[L].outside:location==='gym'?coachLoad[L].pick:longer?lengthPick[L].longer:null;
        return note?<p className="ds-note" role="note"><Info size={18} aria-hidden="true"/><span>{note}</span></p>:null;})()}
      <div className="mf-qw-chips"><span>~{Math.ceil(day.seconds/60)} {tt.ux.min}</span>{focus!=='stretch'&&<span>{fc[intensity]}</span>}<span>{day.items.length} {tt.ux.exercises}</span><span>{tt[location]}</span></div>
      {!warn && !longer && day.minutes < minutes-2 && <p className="mf-qw-lead">{u.budgetHint}</p>}
      <ol className="mf-qw-list" key={shuffle}>{day.items.map((i,n)=>{const e=library.find(e=>e.id===i.id);if(!e)return null;return <li key={i.id} className={selected===i.id?'open':''} style={{'--i':n} as React.CSSProperties}>
        <button type="button" className="mf-qw-row" aria-expanded={selected===i.id} onClick={()=>setSelected(selected===i.id?null:i.id)}>
          <span className="mf-qw-thumb"><img src={e.thumbnailUrl??image} alt=""/></span>
          <span className="mf-qw-row-tx"><strong>{n+1} · {localExercise(e,locale).name.split('—')[0].trim()}</strong>
            <span className="mf-qw-row-m"><span><Repeat2 size={14} aria-hidden="true"/>{i.sets} × {i.target}{i.unit==='seconds'?` ${tt.ux.sec}`:''}</span>{i.perSide&&<span>{u.left} / {u.right}</span>}<span><Timer size={14} aria-hidden="true"/>{u.rest} {i.unit==='reps'?Math.min(120,Math.max(45,Math.round(i.rest))):setRest(i.rest)}s</span></span>
            {(i.weightKg??0)>0&&<small className="load-hint">{coachLoad[L].suggested.replace('{kg}',String(i.weightKg))}</small>}</span>
          <b className="mf-qw-go" aria-hidden="true"><ChevronRight size={18}/></b></button>
        {selected===i.id&&e.videoUrl&&<video {...trimProps(trimOf(e))} className="wi-video mf-qw-video" src={playbackSource(e.videoUrl,prefersLightVideo())!} autoPlay muted loop playsInline controls/>}
      </li>;})}</ol>
      {(day.moreLocked??0)>0&&<button type="button" className="mf-qw-more" onClick={()=>openPlans('full_workout')}><Crown size={18} aria-hidden="true"/><span>{qd.more.replace('{n}',String(day.moreLocked))}</span><em>Premium</em><ChevronRight size={18} aria-hidden="true"/></button>}
      {focus!=='stretch'&&<div className="mf-qw-shuffle"><button type="button" disabled={shuffle>=5} onClick={()=>{if(optionsLocked){openPlans('workout_options');return;}setExclude(day.items.map(i=>i.id));setShuffle(s=>s+1);}}><BeeAvatar mood="happy" size={24} label=""/>{shuffle>=5?fc.shuffleDone:fc.shuffle}{optionsLocked&&<Crown size={16} aria-label="Premium" className="mf-qw-crown"/>}</button>{!optionsLocked&&shuffle<5&&<CreditCost action="workout_pick"/>}{day.picker==='llm'&&<small>{fc.ai}</small>}</div>}
      <StartBar label={busy?tt.ux.starting:data.activeSession?tt.ux.resume:tt.ux.start} busy={busy} icon={busy?<Loader2 className="spin" size={22}/>:undefined} onStart={()=>void start()}/>
    </>}
    <Sheet open={sheet} onOpenChange={setSheet}>
      <SheetContent side="bottom" showCloseButton={false} className="mf-qw-sheet" aria-describedby={undefined}>
        <i className="mf-qw-grab" aria-hidden="true"/>
        <SheetTitle className="mf-qw-sheet-t">{qd.sheetTitle}</SheetTitle>
        <h3 id="mf-qw-dur">{qd.duration}</h3>
        <div className="mf-qw-seg" role="radiogroup" aria-labelledby="mf-qw-dur">{LENGTHS.map(m=><button key={m} type="button" role="radio" aria-checked={draftMins===m} className={draftMins===m?'on':''} onClick={()=>setDraftMins(m)}>{m} {tt.ux.min}</button>)}</div>
        {focus!=='stretch'&&<><h3 id="mf-qw-int">{fc.level}</h3>
        <div className="mf-qw-seg" role="radiogroup" aria-labelledby="mf-qw-int">{(['light','medium','hard'] as const).map(k=>{const lock=optionsLocked&&k!=='medium';return <button key={k} type="button" role="radio" aria-checked={draftInt===k} className={`${draftInt===k?'on':''} ${lock?'locked':''}`} onClick={()=>lock?premiumOnly():setDraftInt(k)}>{lock&&<Lock size={14} aria-label="Premium"/>}{fc[k]}</button>;})}</div></>}
        <button type="button" className="mf-qw-apply" onClick={apply}>{qd.apply}</button>
      </SheetContent>
    </Sheet>
  </section>;
}
