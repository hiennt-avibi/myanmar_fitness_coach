'use client';
import { Play } from '@/shared/app-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { Check, Music2, Pause, VolumeX } from 'lucide-react';
import { useLanguage } from '@/shared/language';
import { Modal } from '@/shared/ui';
import { workoutVoice } from '@/locales/workout-voice';
import { musicChoiceAfter } from '@/shared/music-choice';
import { createDucker } from '@/shared/music-duck';

// Bundled CC BY tracks (public/audio/music, see ATTRIBUTION.md). One shared <audio> element survives screen changes,
// is unlocked by the Start tap and preloaded while the user reads the intro screen, so music starts instantly.
export const TRACKS = [
  { id: 'pump', title: 'Pump', mood: 'Rock', src: '/audio/music/pump.mp3' },
  { id: 'exhilarate', title: 'Exhilarate', mood: 'Rock', src: '/audio/music/exhilarate.mp3' },
  { id: 'pulse', title: 'Pulse', mood: 'Electronic', src: '/audio/music/pulse.mp3' },
  { id: 'funk-game-loop', title: 'Funk Game Loop', mood: 'Funk', src: '/audio/music/funk-game-loop.mp3' },
  { id: 'there-it-is', title: 'There It Is', mood: 'Funk', src: '/audio/music/there-it-is.mp3' },
  { id: 'smooth-move', title: 'Smooth Move', mood: 'Funk', src: '/audio/music/smooth-move.mp3' },
] as const;
const KEY = 'mingalar-music', FULL = 0.55, LOW = 0.18, INTRO = LOW/FULL;
let el: HTMLAudioElement | null = null, wanted = false, introQuiet=false, previewing=false;
function volume(){try{const n=Number(localStorage.getItem('mingalar-music-volume')??FULL);return Number.isFinite(n)?Math.max(0,Math.min(1,n)):FULL;}catch{return FULL;}}
function applyVolume(){if(el)el.volume=volume()*Math.min(introQuiet?INTRO:1,ducker.level());}
const ducker = createDucker({ onLevel: applyVolume });
const listeners = new Set<() => void>();

export function musicChoice(): string {
  try { const v = localStorage.getItem(KEY); if (v === 'none' || TRACKS.some(t => t.id === v)) return v!; } catch { /* optional */ }
  return TRACKS[0].id;
}
function track(id = musicChoice()) { return TRACKS.find(t => t.id === id) ?? null; }
function audio() {
  if (typeof window === 'undefined') return null;
  if (!el) { el = new Audio(); el.loop = true; el.preload = 'auto'; el.volume = FULL; }
  return el;
}
function load(id = musicChoice()) { const a = audio(), t = track(id); if (!a || !t) return a; if (!a.src.endsWith(t.src)) { a.src = t.src; a.load(); } return a; }
export const music = {
  /** Start downloading the chosen track (call on any pre-workout screen). */
  preload() { load(); },
  /** Call inside the Start tap: unlocks playback on iOS/Android without making sound. */
  prime() { const a = load(); if (!a || !track()) return; a.muted = true; void a.play().then(() => { if (!wanted) a.pause(); a.muted = false; }).catch(() => { a.muted = false; }); },
  play() { const a = load(); wanted = true; if (!a || !track()) return; a.muted = false; applyVolume(); void a.play().catch(() => {}); },
  duck(low: boolean) { low ? ducker.begin() : ducker.end(); },
  /** Hard stop: restore music now and drop any pending hold/ramp. */
  releaseDuck() { ducker.release(); },
  /** Keep the whole preparation quiet, including the gaps between spoken cues. */
  intro(low: boolean) { introQuiet=low;applyVolume(); },
  volume(value:number){try{localStorage.setItem('mingalar-music-volume',String(Math.max(0,Math.min(1,value))));}catch{/* optional */}applyVolume();listeners.forEach(f=>f());},
  pause() { wanted = false; el?.pause(); },
  stop() { wanted = false; introQuiet=false; previewing=false; ducker.release(); if (el) { el.pause(); el.currentTime = 0; } },
  choose(id: string) { previewing=false; try { localStorage.setItem(KEY, id); } catch { /* optional */ } const playing = wanted; music.stop(); load(id); if (playing) music.play(); listeners.forEach(f => f()); },
  /** Play a track without writing the saved choice. */
  playPreview(id: string) {
    const a = audio(), t = track(id); if (!a || !t) return;
    previewing = true;
    if (!a.src.endsWith(t.src)) { a.src = t.src; a.load(); }
    a.muted = false; applyVolume(); void a.play().catch(() => {});
  },
  /** Stop the preview and put the element back on the saved track. */
  stopPreview() {
    if (!previewing) return;
    previewing = false;
    const a = el; if (!a) return;
    a.pause(); a.currentTime = 0;
    const saved = track();
    if (saved) { if (!a.src.endsWith(saved.src)) { a.src = saved.src; a.load(); } }
    else a.removeAttribute('src');
    if (wanted && saved) { a.muted = false; applyVolume(); void a.play().catch(() => {}); }
  },
};

/** In-session volume/mute; editing does not select or restart the current track. */
export function MusicControl({onOpenChange}:{onOpenChange?:(open:boolean)=>void}) {
  const {locale}=useLanguage(),v=workoutVoice[locale==='my-MM'?'my':'en'];
  const [open,setOpen]=useState(false),[value,setValue]=useState(FULL);
  const change=(n:number)=>{setValue(n);music.volume(n);};
  const close=()=>{setOpen(false);onOpenChange?.(false);};
  return <><button type="button" className="button secondary audio-btn" aria-label={v.music} onClick={()=>{setValue(volume());setOpen(true);onOpenChange?.(true);}}><Music2 size={22}/></button>
    {open&&<Modal title={v.music} close={close}><label>{v.volume}<input aria-label={v.volume} type="range" min={0} max={1} step={0.05} value={value} onChange={e=>change(Number(e.target.value))}/></label><button className="button secondary" onClick={()=>change(value===0?FULL:0)}><VolumeX size={20}/>{value===0?v.music:v.noMusic}</button><button className="button primary" onClick={close}>OK</button></Modal>}</>;
}

/** Compact chip that opens the track list; shown next to every Start button. `iconOnly`: round icon button (Personal tab). */
export function MusicPicker({ iconOnly = false }: { iconOnly?: boolean } = {}) {
  const { locale } = useLanguage(); const v = workoutVoice[locale === 'my-MM' ? 'my' : 'en'];
  const [open, setOpen] = useState(false), [choice, setChoice] = useState(musicChoice), [draft, setDraft] = useState(musicChoice), [preview, setPreview] = useState<string | null>(null);
  useEffect(() => { const sync = () => setChoice(musicChoice()); sync(); music.preload(); listeners.add(sync); return () => { listeners.delete(sync); }; }, []);
  const [loudness,setLoudness]=useState(FULL);
  useEffect(()=>{setLoudness(volume());},[]);
  const current = track(choice);
  const label = current?.title ?? (iconOnly ? v.noMusic : v.music);
  function openList() { const saved = musicChoice(); setChoice(saved); setDraft(saved); setPreview(null); setLoudness(volume()); setOpen(true); }
  function dismiss() { music.stopPreview(); setPreview(null); setOpen(false); }
  function ok() { const next = musicChoiceAfter(choice, draft, 'ok'); music.choose(next); setChoice(next); setPreview(null); setOpen(false); }
  function previewToggle(id: string) {
    if (preview === id) { music.stopPreview(); setPreview(null); return; }
    music.playPreview(id); setPreview(id);
  }
  return <>
    <button type="button" className={iconOnly ? 'mf-ps-music' : 'music-chip'} onClick={openList} aria-haspopup="dialog" aria-label={`${v.music}: ${label}`}>
      {current ? <Music2 size={iconOnly ? 20 : 18}/> : <VolumeX size={iconOnly ? 20 : 18}/>}
      {iconOnly ? <span className="sr-only">{label}</span> : <span><small>{v.music}</small><strong>{label}</strong></span>}
    </button>
    {open && <Modal title={v.musicTitle} close={dismiss} align="center">
      <div className="music-sheet">
      <label className="music-vol">{v.volume}<input aria-label={v.volume} type="range" min={0} max={1} step={0.05} value={loudness} style={{ ['--pct' as string]: `${Math.round(loudness * 100)}%` }} onChange={e=>{setLoudness(Number(e.target.value));music.volume(Number(e.target.value));}}/></label>
      <ul className="music-list" role="listbox" aria-label={v.musicTitle}>
        <li><div className={`music-row ${draft === 'none' ? 'on' : ''}`} role="option" aria-selected={draft === 'none'}>
          <span className="music-ico" aria-hidden="true"><VolumeX size={18}/></span>
          <button type="button" className="music-name" onClick={() => { music.stopPreview(); setPreview(null); setDraft('none'); }}><strong>{v.noMusic}</strong></button>
          {draft === 'none' && <Check className="music-check" size={18} aria-hidden="true"/>}</div></li>
        {TRACKS.map(t => <li key={t.id}><div className={`music-row ${draft === t.id ? 'on' : ''}`} role="option" aria-selected={draft === t.id}>
          <button type="button" className="music-ico" aria-label={`${v.preview} ${t.title}`} onClick={() => previewToggle(t.id)}>{preview === t.id ? <Pause size={18}/> : <Play size={18}/>}</button>
          <button type="button" className="music-name" onClick={() => setDraft(t.id)}><strong>{t.title}</strong><small>{t.mood}</small></button>
          {draft === t.id && <Check className="music-check" size={18} aria-hidden="true"/>}</div></li>)}
      </ul>
      <button type="button" className="button primary music-done" onClick={ok}>{v.musicDone}</button>
      </div>
    </Modal>}
  </>;
}

/** Sticky bottom bar: music chip + one big Start button. Stays visible while the page scrolls. */
export function StartBar({ label, busy, disabled, onStart, icon }: { label: string; busy?: boolean; disabled?: boolean; onStart: () => void; icon?: ReactNode }) {
  return <div className="start-bar"><MusicPicker/>
    <button type="button" className="start-bar-go" disabled={busy || disabled} onClick={() => { music.prime(); onStart(); }}>{icon ?? <Play size={24}/>}<span>{label}</span></button>
  </div>;
}
