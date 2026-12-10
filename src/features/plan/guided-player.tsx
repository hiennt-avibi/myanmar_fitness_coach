'use client';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { trimOf, trimProps } from '@/shared/video-trim';
import { Play } from '@/shared/app-icons';
import {playbackSource,prefersLightVideo} from '@/shared/video-source';
import {useActiveClock} from './use-active-clock';
import {usePlaybackProgress} from './use-playback-progress';
import {orderedSets} from '@/shared/workout-sequence';
import {NextVideo} from './next-video';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, List, Minus, Pause, Plus, SkipBack, SkipForward } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { actionId, api, localExercise, trainingApi, weightValue } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { track } from '@/shared/analytics';
import { buzz, useWakeLock } from '@/shared/wake-lock';
import type { Exercise, Workout } from '@/shared/types';
import { Modal } from '@/shared/ui';
import { SessionSummary } from '../training/session-summary';
import { trainingErrorText } from '../training/training-hub';
import { useWorkoutAudio } from './workout-audio';
import { music } from './workout-music';
import { CelebrateBurst } from '../gamification/celebrate';
import { cheers, workoutVoice } from '@/locales/workout-voice';
import { MuscleMap } from '../exercises/muscle-map';
import { hasApprovedVideo } from '../exercises/exercise-media';
import { useIntakeLanguage } from '@/shared/intake-language';
import { getLocation, pctColor } from './plan-view';
import { countdownRemaining, estimatedSetSeconds, blockRest, DEMANDING_IDS } from '@/shared/workout-timing';
import { isStretch } from '@/shared/stretch';
import { stretchUi } from '@/locales/stretch';
import { mirrorsSides, mirroredVideo, switchesSideNext, SIDE_SWITCH_SECONDS } from '@/shared/sides';

// Guided, one-set-per-screen player for logged sessions: big media, one main button, full-screen rest, one-tap quit reasons.
type Step = { pid: string; exercise: Exercise; setIndex: number; sets: number; target: number; rest: number; timed: boolean; weightKg: number };
const QUIT = ['later', 'looking', 'too_hard', 'too_easy', 'unclear', 'pain', 'other'] as const;

// design v3 player clock ("00:10")
const mmss = (n: number) => { const v = Math.max(0, Math.floor(n)); return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
export function GuidedPlayer({ sessionId, listView }: { sessionId: string; listView: () => void }) {
  const { data, refresh, notify, go: goApp, workoutOrigin } = useApp(); const go = (v: 'home') => goApp(workoutOrigin ?? v); const { t, locale } = useLanguage(); const tt = useTrainingLanguage(); const u = tt.ux; const copy = useIntakeLanguage();
  const [begun, setBegun] = useState(false); const readyTotal = 10;
  // Owner review 2026-12-04: no "Tap to begin" + Next on entry; the Get ready countdown starts by itself (Start on the intro was the tap).
  useEffect(() => { music.prime(); setBegun(true); }, []);
  const [s, setS] = useState<Workout | null>(null); const [library, setLibrary] = useState<Exercise[]>([]);
  const [phase, setPhase] = useState<'ready' | 'work' | 'rest' | 'summary' | 'feedback' | 'result'>('ready');
  const [result, setResult] = useState<{ change: 'up' | 'same' | 'down'; reason: string; pct: number | null; difficulty: string | null } | null>(null);
  const [count, setCount] = useState(10); const [restLeft, setRestLeft] = useState(0); const [restTotal, setRestTotal] = useState(0);
  const [reps, setReps] = useState(10); const [kg, setKg] = useState(0); const [timer, setTimer] = useState(0); const [running, setRunning] = useState(false);
  const [finishFailed,setFinishFailed]=useState(false);
  const [cheer, setCheer] = useState<{ xp: number } | null>(null);
  const busyRef = useRef(false), finishing = useRef(false), setStartedAt = useRef(0);
  const [editLoad,setEditLoad] = useState(false);
  const [paused,setPaused] = useState(false), [gymElapsed,setGymElapsed] = useState(0);
  const [busy, setBusy] = useState(false); const [quit, setQuit] = useState(false); const [skipped, setSkipped] = useState<string[]>([]);
  const [technique, setTechnique] = useState<'good' | 'needs_work' | 'unknown'>('unknown');
  const [rir, setRir] = useState<number | null>(null);
  const checkpoint=usePlaybackProgress(sessionId,data.user.id);
  const restoredOnce=useRef(false);
  const [activeSeconds,setActiveSeconds]=useState(0);
  const [lightVideo]=useState(prefersLightVideo);
  const videoFor=(e:Exercise)=>playbackSource(e.videoUrl,lightVideo);
  // Second side of a one-sided clip: the pre-rendered flipped file (CSS flip only when none exists).
  const sideVideo=(e:Exercise,second:boolean)=>second?mirroredVideo(videoFor(e))??videoFor(e):videoFor(e);
  const [mediaState,setMediaState]=useState<{url:string|null;ready:boolean;error:boolean}>({url:null,ready:false,error:false});
  const [visible, setVisible] = useState(true);
  const beforeSettings=useRef(false);

  useEffect(() => { const changed = () => { setVisible(!document.hidden); if (document.hidden) { setRunning(false); setPaused(true); } }; document.addEventListener('visibilitychange', changed); return () => document.removeEventListener('visibilitychange', changed); }, []);
  const unit = data.profile?.weightUnit ?? 'kg';
  const experienced = data.profile?.experience === 'advanced' || data.profile?.experience === 'intermediate';
  useWakeLock(phase === 'work' || phase === 'rest' || phase === 'ready');
  const load = async () => setS(await trainingApi<Workout>(`sessions/${sessionId}`));
  useEffect(() => { void load(); trainingApi<Exercise[]>('exercises').then(setLibrary).catch(() => {}); }, [sessionId]);
  const steps: Step[] = useMemo(() => {
    if (!s?.prescriptions) return [];
    const live = s.prescriptions.filter(p => !p.skipped && !skipped.includes(p.id));
    const one = (p: typeof live[number], setIndex: number) => ({
      pid: p.id, exercise: library.find(e => e.id === p.exerciseId) ?? (p.exercise as Exercise), setIndex, sets: p.sets, target: p.reps, rest: p.restSeconds,
      timed: !!(p as { timed?: boolean }).timed || ['time', 'timed'].includes(library.find(e => e.id === p.exerciseId)?.tracking ?? ''), weightKg: p.targetKg });
    // Timed (home) sessions run as circuits: every exercise once, then the next round. Gym keeps straight sets.
    const circuit = live.length > 1 && live.every(p => (p as { timed?: boolean }).timed);
    const order=orderedSets(live,circuit).map(({row,setIndex})=>one(row,setIndex));
    return order.filter(st => !s.sets.some(x => x.exerciseId === st.exercise.id && x.setIndex === st.setIndex));
  }, [s, library, skipped]);
  const cur = steps[0], next = steps[1];
  // Wait for the video at most 3 s; a slow or failed video must never freeze the set timer.
  const [mediaGrace,setMediaGrace]=useState(false);
  useEffect(()=>{setMediaGrace(false);if(phase!=='work')return;const id=setTimeout(()=>setMediaGrace(true),3000);return()=>clearTimeout(id);},[phase,cur?.pid,cur?.setIndex]);
  const mediaReady=mediaGrace||!cur?.exercise.videoUrl||([videoFor(cur.exercise),mirroredVideo(videoFor(cur.exercise))].includes(mediaState.url??'')&&mediaState.ready);
  const gymTargetSeconds = estimatedSetSeconds(reps, !!cur?.exercise.guidance?.perSide);
  const audio = useWorkoutAudio(begun && checkpoint.restored!==undefined && visible && !quit && !paused && ['ready','work','rest','summary'].includes(phase) && (phase!=='work'||mediaReady),open=>{if(open){beforeSettings.current=paused;setPaused(true);}else setPaused(beforeSettings.current);},[cur,next].filter(Boolean).map(x=>x.exercise));
  const spoken=useRef(new Set<string>());
  const voiceOnce=(event:string,run:()=>void)=>{if(!begun||!audio.voice||!visible||quit||paused||checkpoint.restored===undefined||(phase==='ready'&&audio.preparing)||(phase==='work'&&!mediaReady))return;const key=`${sessionId}:${cur?.pid}:${cur?.setIndex}:${phase}:${event}`;if(!spoken.current.has(key)){spoken.current.add(key);run();}};
  // Voice script (locales/workout-voice.ts): "<name> starts in … 5 4 3 2 1", "Go" / "Switch sides", last 3 s of a timed set,
  // "Rest, stretch and relax", then "Get ready, next: <name>" and 3 2 1. Music stays quiet through preparation and recovery, including gaps between cues.
  // One-sided clips (shared/sides.ts): timed moves run side 1 then side 2 as paired sets with a short switch;
  // rep moves are one set, mirrored halfway through the estimated set time.
  const oneSided = mirrorsSides(cur?.exercise.id);
  const secondHalfReps = !!cur && !cur.timed && oneSided && gymTargetSeconds > 0 && gymElapsed >= gymTargetSeconds / 2;
  const switching = !!cur && oneSided && cur.timed && cur.setIndex % 2 === 1;
  const opposite = !!cur && oneSided && (cur.timed ? cur.setIndex % 2 === 1 : secondHalfReps);
  useEffect(() => { if (s && library.length) audio.prefetch([cur,next].filter(Boolean).map(x=>x.exercise)); }, [cur?.exercise.id,next?.exercise.id,audio.server,locale]);
  useEffect(() => { if (!cur || phase !== 'ready') return; if (count === 10) voiceOnce('starts',()=>audio.cue('starts', cur.exercise)); else if (count > 0 && count <= 5) voiceOnce(`count:${count}`,()=>audio.count(count)); }, [phase,count,!!cur,checkpoint.restored,paused,audio.preparing,begun]);
  useEffect(() => { if (cur && phase === 'work'&&mediaReady)voiceOnce('go',()=>audio.cue('go')); }, [phase, cur?.pid, cur?.setIndex,mediaReady]);
  useEffect(() => { if (phase === 'work' && cur?.timed && running && timer === Math.floor(cur.target/2) && cur.target>=20)voiceOnce('encourage',()=>audio.cue('encourage')); if (phase === 'work' && cur?.timed && running && timer > 0 && timer <= 3 && cur.target > 6) voiceOnce(`count:${timer}`,()=>audio.count(timer)); }, [timer]);
  useEffect(() => { if (phase !== 'rest' || !cur) return;
    if (switching) { if (restLeft === restTotal) voiceOnce('side',()=>audio.cue('side')); }
    else if (restLeft === restTotal) voiceOnce('relax',()=>audio.cue('relax'));
    else if (restLeft === Math.min(7, restTotal - 3)) voiceOnce('ready',()=>audio.cue('ready', cur.exercise));
    else if (restLeft > 0 && restLeft <= 3) voiceOnce(`count:${restLeft}`,()=>audio.count(restLeft)); }, [phase, restLeft]);
  useEffect(() => { if (phase === 'work' && secondHalfReps) voiceOnce('side-half',()=>audio.cue('side')); }, [secondHalfReps, phase]);
  useEffect(() => { if (phase === 'summary') { audio.cue('complete'); music.stop(); } }, [phase]);
  useEffect(() => { music.intro(begun && audio.voice && (phase === 'ready' || phase === 'rest' || (phase === 'work' && !mediaReady))); if (!begun || paused || quit || !visible) music.pause(); else if (['ready','work','rest'].includes(phase)) music.play(); }, [begun, paused, quit, visible, phase, audio.voice, mediaReady]);
  useEffect(() => () => music.stop(), []);
  const totalSets = s?.prescriptions?.filter(p => !p.skipped).reduce((n, p) => n + p.sets, 0) ?? 1, doneSets = s?.sets.length ?? 0;
  const nm = (e?: Exercise) => (e ? localExercise(e, locale).name.split('—')[0].trim() : '');
  // reset inputs for each new set
  useEffect(() => { if (!cur) return; const previous = s?.sets.filter(x=>x.exerciseId===cur.exercise.id&&x.completed).sort((a,b)=>b.setIndex-a.setIndex)[0]; setReps(cur.target); setKg(Number(weightValue(previous?.weightKg ?? cur.weightKg, unit).toFixed(1))); setTimer(cur.target); setRunning(false); setRir(null); setGymElapsed(0); }, [cur?.pid, cur?.setIndex]);
  useEffect(()=>{
    if(s?.status==='completed'){setPhase('summary');return;}
    if(!cur||checkpoint.restored===undefined||restoredOnce.current)return;
    restoredOnce.current=true;
    const saved=checkpoint.restored;
    if(saved&&saved.prescriptionId===cur.pid&&saved.setIndex===cur.setIndex){
      setPhase(saved.phase);setCount(saved.phase==='ready'?saved.remaining:10);setRestLeft(saved.phase==='rest'?Math.min(45,saved.remaining):0);setRestTotal(Math.min(45,saved.restTotal));
      setTimer(saved.phase==='work'?Math.min(cur.target,saved.remaining):cur.target);setGymElapsed(saved.gymElapsed);setReps(saved.reps);setKg(saved.kg);setRir(saved.rir);setActiveSeconds(saved.activeSeconds);setPaused(true);
    }else if(s?.status==='completed')setPhase('summary');
  },[cur?.pid,cur?.setIndex,checkpoint.restored,s?.status]);
  useEffect(()=>{if(!begun||!restoredOnce.current||!cur||!['ready','work','rest'].includes(phase))return;
    checkpoint.save({prescriptionId:cur.pid,setIndex:cur.setIndex,phase:phase as 'ready'|'work'|'rest',remaining:phase==='ready'?count:phase==='rest'?restLeft:timer,restTotal,gymElapsed,paused:paused||quit||!visible,reps,kg,rir,activeSeconds});
  },[phase,count,restLeft,timer,gymElapsed,paused,quit,visible,cur?.pid,cur?.setIndex,reps,kg,rir,activeSeconds,begun]);
  useActiveClock(begun && checkpoint.restored!==undefined&&!paused&&!quit&&visible&&!busy&&['ready','work','rest'].includes(phase)&&(phase!=='ready'||!audio.preparing)&&(phase!=='work'||mediaReady),`elapsed:${sessionId}`,n=>setActiveSeconds(v=>v+n));
  // countdown before the first set
  useEffect(() => { if (!begun || checkpoint.restored===undefined || phase !== 'ready' || quit || paused || !visible || !cur || audio.preparing) return; if (count <= 0) { setPhase('work'); return; } const id = setTimeout(() => setCount(c => c - 1), 1000); return () => clearTimeout(id); }, [phase, count, quit, paused, visible, !!cur,checkpoint.restored,audio.preparing,begun]);
  // rest timer
  useEffect(() => { if (!begun || checkpoint.restored===undefined || phase !== 'rest' || quit || paused || !visible) return; if (restLeft <= 0) { buzz(60); setPhase('work'); return; } const id = setTimeout(() => setRestLeft(r => r - 1), 1000); return () => clearTimeout(id); }, [phase, restLeft, quit, paused, visible,checkpoint.restored,begun]);
  // timed sets count down automatically
  // Timers pause while the quit sheet is open (nothing is logged behind the user's back).
  const clockActive=begun && checkpoint.restored!==undefined&&phase==='work'&&!quit&&!paused&&!busy&&visible&&mediaReady;
  const clockId=`${cur?.pid}:${cur?.setIndex}`;
  useActiveClock(clockActive&&!!cur?.timed&&running&&timer>0,clockId,n=>setTimer(v=>Math.max(0,v-n)));
  useEffect(()=>{if(clockActive&&cur?.timed&&running&&timer<=0)void logSet();},[clockActive,cur?.timed,running,timer]);
  useEffect(() => { if (phase === 'work') setStartedAt.current = Date.now(); if (phase === 'work' && cur?.timed) setRunning(true); }, [phase, cur?.pid, cur?.setIndex]);
  // end automatically when nothing is left
  useEffect(() => { if (!finishFailed && checkpoint.restored!==undefined && !busy && !finishing.current && s && library.length && !steps.length && (phase === 'ready' || phase === 'work' || phase === 'rest') && s.sets.length) void finish(); }, [steps.length, phase, busy,checkpoint.restored,finishFailed]);

  useActiveClock(clockActive&&!cur?.timed&&gymElapsed<gymTargetSeconds,clockId,n=>setGymElapsed(v=>Math.min(gymTargetSeconds,v+n)));
  // rep sets advance on their own when the estimated set time is full (the bar is full), like timed sets
  useEffect(()=>{if(clockActive&&cur&&!cur.timed&&gymTargetSeconds>0&&gymElapsed>=gymTargetSeconds&&validLoad)void logSet();},[clockActive,cur?.timed,gymElapsed,gymTargetSeconds]);
  useEffect(()=>{const video=document.querySelector<HTMLVideoElement>('.player-media video');if(!video)return;if(!begun||paused||quit||!visible)video.pause();else void video.play().catch(()=>{});},[begun,paused,quit,visible,phase,cur?.pid,cur?.setIndex]);
  async function logSet() {
    if (!cur || busyRef.current) return; busyRef.current=true; setBusy(true); setRunning(false);
    const recovery=cur.timed&&switchesSideNext(cur.exercise.id,cur.setIndex,next?.exercise.id)?SIDE_SWITCH_SECONDS:blockRest(cur.rest,cur.setIndex,cur.timed,next?.exercise.id!==cur.exercise.id,!!next&&cur.timed&&Math.floor(next.setIndex/(mirrorsSides(next.exercise.id)?2:1))>Math.floor(cur.setIndex/(mirrorsSides(cur.exercise.id)?2:1)),doneSets/Math.max(1,totalSets-1),DEMANDING_IDS.has(cur.exercise.id)||(cur.weightKg??0)>0||(cur.exercise.tags??[]).includes('jumping'));
    try {
      await api(`sessions/${sessionId}/sets`, { exerciseId: cur.exercise.id, setIndex: cur.setIndex, reps: cur.timed ? 0 : reps, weight: cur.timed ? 0 : kg, unit, restSeconds: recovery, ...(rir !== null && !cur.timed ? { rir } : {}), ...(cur.timed ? { seconds: Math.max(1, cur.target - timer) } : {}) });
      buzz(30); await load();
      if (steps.length > 1) { setRestTotal(recovery); setRestLeft(recovery); setPhase('rest'); }
    } catch (e) { if (!(await endedElsewhere(e))) notify(trainingErrorText(e, t, tt)); } finally { busyRef.current=false; setBusy(false); }
  }
  // The session was finished/abandoned elsewhere (other tab/device or server): never trap the user in the player.
  async function endedElsewhere(e: unknown) {
    if (!(e instanceof Error) || e.message !== 'WORKOUT_ENDED') return false;
    checkpoint.stop(); music.stop();
    try { const fresh = await trainingApi<Workout>(`sessions/${sessionId}`); setS(fresh); await refresh(); if (fresh.status === 'completed') { setFinishFailed(false); setPhase('summary'); return true; } } catch { /* fall through */ }
    await refresh(); go('home'); return true;
  }
  async function skipExercise() {
    if (!cur || !s || busyRef.current) return; busyRef.current=true;setBusy(true);const pid = cur.pid;setRunning(false);
    try { await trainingApi(`sessions/${sessionId}/action`, { actionId: actionId(), revision: s.revision ?? 0, kind: 'skip', prescriptionId: pid }); await load();setSkipped(x=>[...x,pid]);setRestLeft(10);setRestTotal(10);setPhase('rest'); } catch(e) {if(!(await endedElsewhere(e)))notify(trainingErrorText(e,t,tt));} finally {busyRef.current=false;setBusy(false);}
  }
  async function finish(reason = '') {
    if(finishing.current)return;finishing.current=true;setBusy(true);setFinishFailed(false);
    try { await checkpoint.flush().catch(()=>{/* a stale checkpoint must never block finishing */});checkpoint.stop();const r = await api<{ reward: { awarded: boolean; xp: number; streak?: number } }>(`sessions/${sessionId}/finish`, { note: reason ? `quit:${reason}` : '' }); await refresh(); await load(); setPhase('summary'); if (!reason) setCheer({ xp: r.reward?.awarded ? r.reward.xp : 0 }); }
    catch (e) { finishing.current=false; if (await endedElsewhere(e)) return; checkpoint.resume();setFinishFailed(true);notify(trainingErrorText(e, t, tt)); } finally { setBusy(false); }
  }
  async function quitWith(reason: typeof QUIT[number]) {
    track({ name: 'workout_quit', props: { reason } }); setQuit(false);
    if (finishing.current) return;
    finishing.current = true; setBusy(true);
    // Every reason takes the same path. The server stores quit:<reason> and abandons, so pain still reaches adaptation without a completed-only feedback call.
    try {
      await checkpoint.flush().catch(() => { /* a stale checkpoint must never block leaving */ });
      checkpoint.stop(); music.stop();
      await api(`sessions/${sessionId}/finish`, { note: `quit:${reason}` });
      await refresh(); notify(u.quitKept); go('home');
    } catch (e) {
      finishing.current = false;
      if (await endedElsewhere(e)) return;
      checkpoint.resume(); notify(trainingErrorText(e, t, tt));
    } finally { setBusy(false); }
  }
  async function feedback(difficulty: 'too_easy' | 'right' | 'too_hard', pain: boolean) {
    setBusy(true);
    try { await trainingApi(`sessions/${sessionId}/feedback`, { difficulty, pain, technique }); } catch (e) { notify(trainingErrorText(e, t, tt)); setBusy(false); return; }
    // the plan re-evaluates this session: heavier / same / lighter, with the reason
    try { const p = await trainingApi<{ lastAdapt: { sessionId: string; change: 'up' | 'same' | 'down'; reason: string; pct: number | null; difficulty: string | null } | null }>(`plan?location=${getLocation(data.profile?.trainingLocation, data.trainingModes)}`);
      if (p.lastAdapt?.sessionId === sessionId) { setResult(p.lastAdapt); setPhase('result'); return; } } catch { /* not a programme session */ }
    setBusy(false); go('home');
  }
  if (!s || !library.length) return <section className="player"><div className="sk sk-hero"/></section>;
  if (!steps.length && !s.sets.length && ['ready', 'work', 'rest'].includes(phase)) return <section className="panel session-result"><h2>{u.allSkippedTitle}</h2><p className="muted">{u.allSkippedHint}</p>
    <button type="button" className="button primary big-start" disabled={busy} onClick={() => void quitWith('later')}>{u.backToPlan}</button></section>;
  if(finishFailed)return <section className="panel"><p role="alert">{copy.saveError}</p><button className="button primary" disabled={busy} onClick={()=>void finish()}>{u.doneSet}</button></section>;
  if (phase === 'summary') { const c = cheers[locale === 'my-MM' ? 'my' : 'en']; return <><SessionSummary session={s} library={library} onContinue={() => setPhase('feedback')}/>{cheer && <CelebrateBurst text={c.workout} extra={cheer.xp ? c.xp.replace('{xp}', String(cheer.xp)) : undefined} closeLabel={c.close} onClose={() => setCheer(null)}/>}</>; }
  if (phase === 'result' && result) return <section className="panel session-result"><h2>{u.resultTitle}</h2>
    <div className="result-pct" style={{ ['--p' as string]: `${result.pct ?? 100}%`, ['--c' as string]: pctColor(result.pct ?? 100) }}><strong>{result.pct ?? 100}%</strong><small>{u.completed}</small></div>
    <p className={`change-note ${result.change}`}>{u.adaptReason[result.reason as keyof typeof u.adaptReason]} {u.adaptChange[result.change]}</p>
    <button type="button" className="button primary big-start" onClick={() => go('home')}>{u.backToPlan}</button></section>;
  if (phase === 'feedback') return <section className="panel quick-feedback"><h2>{u.howWasIt}</h2>
    <fieldset><legend>{tt.adaptive.technique}</legend><div className="adaptive-actions">{(['good','needs_work','unknown'] as const).map(k => <button type="button" className={`button ${technique === k ? 'primary' : 'secondary'}`} aria-pressed={technique === k} key={k} onClick={() => setTechnique(k)}>{k === 'good' ? tt.adaptive.good : k === 'needs_work' ? tt.adaptive.needsWork : tt.adaptive.unknown}</button>)}</div></fieldset>
    <div className="feedback-faces">{(['too_easy', 'right', 'too_hard'] as const).map(d => <button key={d} type="button" className="quiz-option" disabled={busy} onClick={() => void feedback(d, false)}><strong>{u.difficulty[d]}</strong></button>)}</div>
    <button type="button" className="button secondary" disabled={busy} onClick={() => void feedback('right', true)}>{u.hadPain}</button>
    <button type="button" className="text-button" onClick={() => go('home')}>{u.skip}</button></section>;
  const side = oneSided ? (opposite?copy.right:copy.left) : '';
  const perSide = !!cur?.exercise.guidance?.perSide;
  const gymRemaining = countdownRemaining(gymTargetSeconds, gymElapsed);
  const validLoad = Number.isInteger(reps)&&reps>=1&&reps<=100&&Number.isFinite(kg)&&kg>=0&&kg<=400;
  const media = (e:Exercise) => hasApprovedVideo(e)
    ? <video {...trimProps(trimOf(e))} key={sideVideo(e,opposite)} className={opposite&&!mirroredVideo(videoFor(e))?'opposite-side':''} data-side={oneSided?(opposite?'2':'1'):undefined} src={sideVideo(e,opposite)!} poster={e.thumbnailUrl??undefined} autoPlay={begun} muted loop playsInline preload="auto" onLoadedData={()=>setMediaState({url:sideVideo(e,opposite)!,ready:true,error:false})} onPlaying={()=>setMediaState({url:sideVideo(e,opposite)!,ready:true,error:false})} onWaiting={()=>setMediaState({url:sideVideo(e,opposite)!,ready:false,error:false})} onError={()=>setMediaState({url:sideVideo(e,opposite)!,ready:false,error:true})}/>
    : <div className="player-poster"><MuscleMap primary={e.primaryMuscles??[]} secondary={e.secondaryMuscles??[]}/></div>;
  async function nextBlock(){ if(!cur||Date.now()-setStartedAt.current<1000)return; /* ignore double taps right after a set starts */if(cur.timed&&timer>=cur.target)await skipExercise();else await logSet(); }
  const progressRows = s.prescriptions?.filter(p => !p.skipped && !skipped.includes(p.id)) ?? [];
  const currentExercise = progressRows.findIndex(p => p.id === cur?.pid);
  return <section className={`player minimal-player phase-${phase}`} aria-busy={busy}>
    <div className="player-exercise-track" role="progressbar" aria-label={u.exercises} aria-valuemin={0} aria-valuemax={totalSets} aria-valuenow={doneSets}>{progressRows.map(p => { const done = s.sets.filter(x => x.exerciseId === p.exerciseId).length; return <span key={p.id} className={cur?.pid===p.id?'is-current':''}><i style={{width:`${Math.min(100,done/Math.max(1,p.sets)*100)}%`}}/></span>; })}</div>
    <div className="player-bar">
      <button type="button" className="icon-button player-back" aria-label={u.quit} onClick={()=>setQuit(true)}><ChevronLeft size={24}/></button>
      <span className="player-exercise-position" aria-label={`${Math.max(1,currentExercise+1)} / ${progressRows.length} ${u.exercises}`}>{Math.max(1,currentExercise+1)} / {progressRows.length}</span>
      <button type="button" className="icon-button" aria-label={paused?u.resumeTimer:u.pause} disabled={!begun} onClick={()=>{setPaused(v=>!v);setRunning(true);}}>{paused?<Play size={24}/>:<Pause size={24}/>}</button>
    </div>
    {audio.controls}
    <NextVideo src={cur&&oneSided&&!cur.timed&&!opposite?mirroredVideo(videoFor(cur.exercise)):next?sideVideo(next.exercise,mirrorsSides(next.exercise.id)&&next.timed&&next.setIndex%2===1):undefined}/>
    {/* design "3 · Nghỉ giữa set" (2026-12-04 rev): title, big clock, next movement with its video, white "Skip rest" pill */}
    {cur && phase==='rest' && (()=>{ const wv=workoutVoice[locale==='my-MM'?'my':'en'];
      const dose=(cur.timed?tt.doseSeconds:tt.doseReps).replace('{sets}',String(cur.sets)).replace('{target}',String(cur.target));
      return <div className="pr-rest" role="group" aria-label={u.rest}>
        <div className="pr-top"><h2 className="pr-lab">{switching?wv.switchSide:u.rest}</h2>
          <span key={restLeft} className="pr-t" role="timer" aria-live="off">{mmss(restLeft)}</span>
          <div className="pr-act">
            <button type="button" className="pr-pause" disabled={!begun} onClick={()=>{setPaused(v=>!v);setRunning(true);}}>{paused?<><Play size={18}/>{u.resumeTimer}</>:<><Pause size={18}/>{u.pause}</>}</button>
            <button type="button" className="pr-skip" disabled={busy} onClick={()=>setRestLeft(0)}>{u.skipRest}<SkipForward size={18}/></button></div></div>
        <div className="pr-nx"><span className="pr-k">{u.next} {Math.max(1,currentExercise+1)}/{progressRows.length}</span>
          <p className="pr-nn"><b className="pr-n">{nm(cur.exercise)}{side?` · ${side}`:''}</b><small className="pr-d">{dose}</small></p></div>
        <div className="player-media pr-card">{media(cur.exercise)}{!mediaReady&&<span role="status">{mediaState.error?tt.adaptive.audioError:t.loading}</span>}<i className="pr-pg" style={{width:`${restTotal?Math.min(100,restLeft/restTotal*100):0}%`}}/></div>
      </div>; })()}
    {/* design "1 · Get ready" + "2 · Đang tập" (2026-12-04 rev): one layout. Full-bleed video; panel with state chip +
        position, name, centred clock, thin orange progress, then Prev / round play / Next. In Get ready, play and Next start now. */}
    {cur && (phase==='work'||phase==='ready') && (()=>{ const ready=phase==='ready', wv=workoutVoice[locale==='my-MM'?'my':'en'];
      const pct=Math.min(100,Math.max(0,ready?(readyTotal-count)/Math.max(1,readyTotal)*100:cur.timed?(cur.target-timer)/Math.max(1,cur.target)*100:gymElapsed/Math.max(1,gymTargetSeconds)*100));
      const clock=ready?count:cur.timed?timer:gymRemaining;
      return <div className={`minimal-stage pw-stage ${ready?'pw-ready':''}${ready&&count<=3?' is-last3':''}`}>
      <div className="player-media">{media(cur.exercise)}{!mediaReady&&<span role="status">{mediaState.error?tt.adaptive.audioError:t.loading}</span>}</div>
      {ready&&<div className="pw-gr" role="group" aria-label={u.readyToGo}><h1 className="pw-gr-h">{u.readyToGo}</h1><span className="pw-gr-n" role="timer" aria-live="off">{count}</span><p className="pw-gr-c">{Math.max(1,currentExercise+1)}/{progressRows.length}</p><p className="pw-gr-en">{nm(cur.exercise)}{side?` · ${side}`:''}</p></div>}
      <div className="pw-panel">
        <div className="pw-row"><span className="pw-chip">{ready?u.readyToGo:isStretch(cur.exercise)?[stretchUi[locale==='my-MM'?'my':'en'].badge,side].filter(Boolean).join(' · '):side || u.setOf.replace('{a}',String(cur.setIndex+1)).replace('{b}',String(cur.sets))}</span><span className="pw-pos">{Math.max(1,currentExercise+1)} / {progressRows.length} {u.exercises}</span></div>
        <h2 className="pw-name">{nm(cur.exercise)}{ready&&side?` · ${side}`:''}</h2>
        {ready&&<small className="pw-dose">{(cur.timed?tt.doseSeconds:tt.doseReps).replace('{sets}',String(cur.sets)).replace('{target}',String(cur.target))}</small>}
        <strong key={`${phase}:${clock}`} className="pw-t" role={ready?undefined:'timer'} aria-live="off">{mmss(ready?(cur.timed?cur.target:gymTargetSeconds):clock)}</strong>
        {!ready&&!cur.timed&&<p className="pw-gym"><small>{gymRemaining>0?copy.estimatedSet:copy.finishSet}</small><button type="button" className="text-button gym-target" onClick={()=>{setEditLoad(true);setPaused(true);}}>{reps} {u.reps}{perSide?` · ${tt.perSide}`:''} · {kg} {unit}</button></p>}
        <div className="pw-prog" role="progressbar" aria-label={ready?u.readyToGo:u.setOf.replace('{a}',String(cur.setIndex+1)).replace('{b}',String(cur.sets))} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}><i style={{width:`${pct}%`}}/><b style={{left:`${pct}%`}}/></div>
        {ready
          ? <div className="pw-ctl pw-ctl-ready"><button type="button" className="pw-start" disabled={busy} onClick={()=>{setPaused(false);setCount(0);}}>{u.start}</button></div>
          : <div className="pw-ctl">
            <button type="button" className="pw-side" disabled aria-label={wv.prev}><SkipBack size={16}/>{wv.prev}</button>
            <button type="button" className="pw-play" aria-label={paused?u.resumeTimer:u.pause} disabled={!begun} onClick={()=>{setPaused(v=>!v);setRunning(true);}}>{paused?<Play size={20}/>:<Pause size={20}/>}</button>
            <button type="button" className="pw-side" aria-label={cur.timed?u.next:u.doneSet} disabled={!begun||busy||(!cur.timed&&!validLoad)} onClick={()=>{setPaused(false);void nextBlock();}}><SkipForward size={16}/>{busy?'…':cur.timed?u.next:u.doneSet}</button>
          </div>}
      </div>
    </div>; })()}
    {editLoad&&<Modal title={tt.weight} close={()=>{setEditLoad(false);setPaused(false);}}><label>{u.reps}<input type="number" min={1} max={100} value={reps} onChange={e=>setReps(Number(e.target.value))}/></label><label>{tt.weight} ({unit})<input type="number" min={0} max={400} step={0.5} value={kg} onChange={e=>setKg(Number(e.target.value))}/></label><label>{tt.rirLabel}<select value={rir??''} onChange={e=>setRir(e.target.value===''?null:Number(e.target.value))}><option value="">{tt.adaptive.unknown}</option>{[0,1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</select></label><button className="button primary" disabled={!Number.isFinite(reps)||reps<1||reps>100||!Number.isFinite(kg)||kg<0||kg>400} onClick={()=>{setEditLoad(false);setPaused(false);}}>{u.doneSet}</button></Modal>}
    {/* design "Thoát giữa chừng": bottom sheet, one-tap reasons stacked full width, Keep going */}
    <Sheet open={quit} onOpenChange={setQuit}>
      <SheetContent side="bottom" showCloseButton={false} className="mf-qw-sheet mf-quit" aria-describedby="mf-quit-hint">
        <i className="mf-qw-grab" aria-hidden="true"/>
        <SheetTitle className="mf-qw-sheet-t">{u.quitTitle}</SheetTitle>
        <p id="mf-quit-hint" className="mf-quit-hint">{u.quitHint}</p>
        <div className="mf-quit-reasons">{QUIT.map(r => <button key={r} type="button" onClick={() => void quitWith(r)}>{u.quitReasons[r]}</button>)}</div>
        <button type="button" className="mf-qw-apply" onClick={() => setQuit(false)}>{u.keepGoing}</button>
      </SheetContent>
    </Sheet>
  </section>;
}
