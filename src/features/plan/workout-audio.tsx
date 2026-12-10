'use client';
import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Expand } from 'lucide-react';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { localExercise } from '@/shared/client';
import { voiceStatus } from '@/shared/voice';
import { countWords, WORKOUT_COUNT_REVISION, voiceLine, type VoiceKey } from '@/locales/workout-voice';
import { workoutDeviceVoice } from '@/shared/voice-language';
import type { Exercise } from '@/shared/types';
import { music, MusicPicker } from './workout-music';

export type Cue = 'starts' | 'go' | 'side' | 'relax' | 'ready' | 'complete' | 'encourage';
const KEY: Record<Cue, VoiceKey> = { starts: 'startsIn', go: 'go', side: 'switchSide', relax: 'rest', ready: 'getReady', complete: 'done',encourage:'encourage' };
const VOICE_KEY = 'mingalar-voice';
// Clips from the owner's TTS gateway (server /api/training/tts/cue, keys stay server-side, cached on the Volume).
// Fetched ahead into blob URLs so a cue plays instantly; kept for the whole app session.
const clips = new Map<string, Promise<string | null>>();
function clip(url: string) {
  let p = clips.get(url);
  if (!p) {
    if(clips.size>=48){const key=clips.keys().next().value!;const old=clips.get(key);clips.delete(key);void old?.then(src=>{if(src)URL.revokeObjectURL(src);});}
    p = fetch(url,{signal:AbortSignal.timeout(15000)}).then(r => r.ok && (r.headers.get('content-type') ?? '').includes('audio') ? r.blob() : null).then(b => b ? URL.createObjectURL(b) : null).catch(() => null).then(src=>{if(!src)clips.delete(url);return src;}); clips.set(url, p); }
  return p;
}
const cueUrl=(lang:'my'|'en',kind:Cue|'count',id?:string,n?:number)=>`/api/training/tts/cue?cachedOnly=1&kind=${kind}${id?`&exerciseId=${encodeURIComponent(id)}`:''}${n?`&n=${n}`:''}&lang=${lang}${kind==='count'?`&v=${WORKOUT_COUNT_REVISION}`:''}`;
const preparations=new Map<string,Promise<boolean>>();
/** Generate missing fixed clips once on the server, then load this session's audio. */
export function prepareWorkoutAudio(exerciseIds:string[],lang:'my'|'en') {
  try{if(localStorage.getItem(VOICE_KEY)==='off')return Promise.resolve(true);}catch{/* optional */}
  const ids=[...new Set(exerciseIds)].slice(0,2),key=JSON.stringify([lang,ids]);
  const existing=preparations.get(key);if(existing)return existing;
  if(preparations.size>=24)preparations.delete(preparations.keys().next().value!);
  const job=(async()=>{
    try{
      if(!(await voiceStatus())[lang])return false;
      const response=await fetch('/api/training/tts/prepare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lang,exerciseIds:ids}),signal:AbortSignal.timeout(120000)});
      if(!response.ok)return false;
      const result=await response.json();
      const urls=[...(['go','side','relax','complete','encourage'] as const).map(k=>cueUrl(lang,k)),...Array.from({length:5},(_,i)=>cueUrl(lang,'count',undefined,i+1)),...ids.flatMap(id=>(['starts','ready'] as const).map(k=>cueUrl(lang,k,id)))];
      let cursor=0,ok=result.failed===0;
      await Promise.all(Array.from({length:3},async()=>{while(cursor<urls.length){if(!await clip(urls[cursor++]))ok=false;}}));
      return ok;
    }catch{return false;}
  })().then(ok=>{if(!ok)preparations.delete(key);return ok;});
  preparations.set(key,job);return job;
}

/** Voice guide: the server voice (TTS_* Myanmar / TTS_EN_* English) when configured, otherwise the device speech
 *  engine (English when the device has no Burmese voice). On by default; music is ducked while a cue plays. */
export function useWorkoutAudio(active: boolean, onSettingsChange?:((open:boolean)=>void), exercises:Exercise[]=[]) {
  const { locale } = useLanguage(), training = useTrainingLanguage(), a = training.adaptive;
  const lang = locale === 'my-MM' ? 'my' : 'en';
  const [voice, setVoice] = useState(true), [server, setServer] = useState(false), [error, setError] = useState(false);
  const [statusReady,setStatusReady]=useState(false),[preparedKey,setPreparedKey]=useState('');
  const exerciseKey=JSON.stringify([lang,[...new Set(exercises.map(e=>e.id))].slice(0,2)]);
  const preparing=voice&&(!statusReady||(server&&preparedKey!==exerciseKey));
  const activeRef = useRef(active); activeRef.current = active;
  const player = useRef<HTMLAudioElement | null>(null), seq = useRef(0), duckOpen = useRef(false);
  useEffect(() => {let dead=false;setStatusReady(false);try { setVoice(localStorage.getItem(VOICE_KEY) !== 'off'); } catch { /* optional */ } window.speechSynthesis?.getVoices(); void voiceStatus().then(s => {if(!dead){setServer(!!s[lang]);setStatusReady(true);}});return()=>{dead=true;};}, [lang]);
  useEffect(()=>{if(!server||!voice||!exercises.length)return;let dead=false;
    void prepareWorkoutAudio(exercises.map(e=>e.id),lang).then(ok=>{if(!dead){setError(!ok);setPreparedKey(exerciseKey);}});
    return()=>{dead=true;};
  },[exerciseKey,server,voice]);
  const stopSpeech = () => {
    seq.current++;
    window.speechSynthesis?.cancel();
    const el = player.current;
    if (el) { el.onplaying = null; el.onended = null; el.onerror = null; el.pause(); }
  };
  const stopAll = () => { stopSpeech(); duckOpen.current = false; music.releaseDuck(); };
  useEffect(() => () => { stopAll(); }, []);
  useEffect(() => { stopAll(); }, [active,lang]);
  const url = (kind: Cue | 'count', id?: string, n?: number) => cueUrl(lang,kind,id,n);
  const beginCue = () => { if (duckOpen.current) return; duckOpen.current = true; music.duck(true); };
  const endCue = () => { if (!duckOpen.current) return; duckOpen.current = false; music.duck(false); };
  const device = (text: string, v: SpeechSynthesisVoice, id: number) => {
    if (!window.speechSynthesis) { endCue(); return; }
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang;
    let ended = false;
    u.onstart = () => { if (ended || id !== seq.current) return; beginCue(); };
    u.onend = u.onerror = () => { if (ended || id !== seq.current) return; ended = true; endCue(); };
    speechSynthesis.speak(u);
  };
  const fallback = (kind: Cue | 'count', e?: Exercise, n?: number, id = seq.current) => {
    const v = workoutDeviceVoice(window.speechSynthesis?.getVoices() ?? [], lang);
    if (!v) { setError(true); endCue(); return; }
    const l = v.lang.toLowerCase().replaceAll('_','-').split('-')[0] === 'my' ? 'my' : 'en';
    const name = e ? localExercise(e, l === 'my' ? 'my-MM' : 'en').name.split('—')[0].trim() : '';
    device(kind === 'count' ? countWords[l][n ?? 0] ?? '' : voiceLine(l, KEY[kind], { name }), v, id);
  };
  const play = async (kind: Cue | 'count', e?: Exercise, n?: number) => {
    if (!voice || !activeRef.current) return;
    stopSpeech();
    const id = seq.current;
    if (!server) { fallback(kind, e, n, id); return; }
    window.speechSynthesis?.cancel();
    const src = await clip(url(kind, e?.id, n));
    if (id !== seq.current || !activeRef.current) return;
    if (!src) { setError(true); fallback(kind, e, n, id); return; }
    const el = player.current ??= new Audio(); el.pause();
    let ended = false;
    el.onplaying = () => { if (ended || id !== seq.current) return; beginCue(); };
    el.onended = el.onerror = () => { if (ended || id !== seq.current) return; ended = true; endCue(); };
    el.src = src;
    void el.play().catch(() => { if (id !== seq.current || !activeRef.current) return; setError(true); fallback(kind, e, n, id); });
  };
  /** Fetch every clip a session will need (names of its exercises, numbers, fixed cues) before it starts. */
  const prefetch = (exercises: Exercise[]) => {
    if (!server || !voice || !activeRef.current) return;
    void prepareWorkoutAudio(exercises.map(e=>e.id),lang);
  };
  const toggle = () => { const on = !voice; setVoice(on); try { localStorage.setItem(VOICE_KEY, on ? 'on' : 'off'); } catch { /* optional */ } if (!on) stopAll(); };
  const controls = <div className="workout-audio">
    <div className="adaptive-actions"><button type="button" className="button secondary audio-btn" aria-label={voice ? a.voiceOn : a.voiceOff} title={voice ? a.voiceOn : a.voiceOff} aria-pressed={voice} onClick={toggle}>{voice ? <Mic size={22}/> : <MicOff size={22}/>}<span className="sr-only">{voice ? a.voiceOn : a.voiceOff}</span></button>
      <MusicPicker player onOpenChange={onSettingsChange}/>
      <button type="button" className="button secondary audio-btn" aria-label={a.fullscreen} title={a.fullscreen} onClick={() => { const p = document.querySelector('.player'); const o = screen.orientation as ScreenOrientation & { lock?: (v: string) => Promise<void> }; if (document.fullscreenElement) { try { o?.unlock?.(); } catch {} void document.exitFullscreen(); } else if (p?.requestFullscreen) void p.requestFullscreen().then(() => { void o?.lock?.('landscape')?.catch(() => {}); }, () => setError(true)); else setError(true); }}><Expand size={22}/><span className="sr-only">{a.fullscreen}</span></button></div>
    {preparing&&<small role="status">{training.voiceLoading}</small>}
    {(error||(statusReady&&voice&&!server)) && <small role="status">{a.audioError}</small>}
  </div>;
  return {
    cue: (kind: Cue, e?: Exercise) => void play(kind, e),
    count: (n: number) => void play('count', undefined, n),
    prefetch, controls, voice, server, preparing,
  };
}
