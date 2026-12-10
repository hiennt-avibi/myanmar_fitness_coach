'use client';
import { Maximize, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject } from 'react';
import { localExercise } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { clock, useTrainingLanguage } from '@/shared/training-language';
import { trimOf, trimProps } from '@/shared/video-trim';
import { playbackSource } from '@/shared/video-source';
import type { Exercise } from '@/shared/types';
import { Modal } from '@/shared/ui';
import { music, musicChoice } from './workout-music';

function sheetSound(on: boolean) {
  if (!on || musicChoice() === 'none') { music.pause(); return; }
  music.prime();
  music.play();
}

export function stopExerciseVideo(video: HTMLVideoElement | null | undefined) {
  if (!video) return;
  video.pause();
}

export function ExerciseVideoSheet({ exercise, open, onClose }: { exercise: Exercise | null; open: boolean; onClose: () => void }) {
  const { locale } = useLanguage();
  const tt = useTrainingLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const name = exercise ? localExercise(exercise, locale).name.split('—')[0].trim() : '';
  function close() {
    stopExerciseVideo(videoRef.current);
    sheetSound(false);
    if (document.fullscreenElement) void document.exitFullscreen();
    onCloseRef.current();
  }
  useEffect(() => () => {
    stopExerciseVideo(videoRef.current);
    sheetSound(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }, []);
  useEffect(() => {
    if (!open) return;
    const dialog = document.querySelector<HTMLElement>('dialog:has(.mf-ex-body)');
    if (!dialog) return;
    let startY: number | null = null;
    const down = (event: PointerEvent) => {
      if ((event.target as HTMLElement | null)?.closest('video,button,a,input,.mf-ex-frame')) return;
      startY = event.clientY;
    };
    const up = (event: PointerEvent) => {
      if (startY != null && event.clientY - startY > 88) close();
      startY = null;
    };
    dialog.addEventListener('pointerdown', down);
    dialog.addEventListener('pointerup', up);
    dialog.addEventListener('pointercancel', up);
    return () => {
      dialog.removeEventListener('pointerdown', down);
      dialog.removeEventListener('pointerup', up);
      dialog.removeEventListener('pointercancel', up);
    };
  }, [open, exercise?.id]);
  if (!open || !exercise) return null;
  const src = playbackSource(exercise.videoUrl, false);
  return <Modal title={name} close={close} align="center">
    <div className="mf-ex-body">
      {src
        ? <ExerciseClip key={exercise.id} exercise={exercise} src={src} videoRef={videoRef} onClose={close}/>
        : <div className="mf-ex-frame is-fallback">{exercise.thumbnailUrl ? <img src={exercise.thumbnailUrl} alt=""/> : null}<p>{tt.noVideo}</p></div>}
    </div>
  </Modal>;
}

function ExerciseClip({ exercise, src, videoRef, onClose }: { exercise: Exercise; src: string; videoRef: MutableRefObject<HTMLVideoElement | null>; onClose: () => void }) {
  const { t } = useLanguage();
  const tt = useTrainingLanguage();
  const frameRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const trim = trimOf(exercise);
  const props = trimProps(trim);
  const start = trim?.start ?? 0;
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [wide, setWide] = useState(false);
  const [hud, setHud] = useState(true);
  const rejecting = useRef(false);
  const hideTimer = useRef(0);
  const hudOn = useRef(true);
  const hiddenOnDown = useRef(false);
  const pct = `${duration > 0 ? Math.min(100, (time / duration) * 100) : 0}%`;
  function showHud() {
    hudOn.current = true;
    setHud(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (dragging.current) { showHud(); return; }
      hudOn.current = false;
      setHud(false);
    }, 2000);
  }
  function bind(node: HTMLVideoElement | null) {
    videoRef.current = node;
    props.ref(node);
  }
  function windowOf(video: HTMLVideoElement) {
    const end = trim?.end != null && Number.isFinite(video.duration) ? Math.min(trim.end, video.duration) : video.duration;
    return { start, length: Math.max(0, (Number.isFinite(end) ? end : 0) - start) };
  }
  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  }
  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    const next = !muted;
    video.muted = next;
    setMuted(next);
    sheetSound(!next);
  }
  useEffect(() => {
    const video = videoRef.current;
    if (video) video.muted = muted;
  }, [muted]);
  useEffect(() => () => { sheetSound(false); }, []);
  function toggleWide() {
    const frame = frameRef.current;
    if (!frame) return;
    if (document.fullscreenElement || wide) {
      if (document.fullscreenElement) void document.exitFullscreen();
      setWide(false);
      return;
    }
    setWide(true);
    showHud();
    const request = frame.requestFullscreen?.bind(frame);
    if (request) void request().catch(() => {});
  }
  function seek(seconds: number) {
    const video = videoRef.current;
    const next = Math.max(0, seconds);
    setTime(next);
    if (video) video.currentTime = start + next;
  }
  useEffect(() => {
    const onFs = () => {
      const el = document.fullscreenElement;
      if (el && el !== frameRef.current) {
        rejecting.current = true;
        void document.exitFullscreen();
        setWide(true);
        return;
      }
      if (!el && rejecting.current) {
        rejecting.current = false;
        setWide(true);
        return;
      }
      setWide(!!el);
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
  useEffect(() => {
    showHud();
    return () => window.clearTimeout(hideTimer.current);
  }, []);
  function onDown() {
    hiddenOnDown.current = !hudOn.current;
    showHud();
  }
  function onUp(event: { target: EventTarget | null }) {
    if ((event.target as HTMLElement | null)?.closest('button,input')) return;
    if (hiddenOnDown.current) return;
    togglePlay();
  }
  return <div className={`mf-ex-frame${wide ? ' is-wide' : ''}${hud ? '' : ' is-idle'}`} ref={frameRef}
    onPointerEnter={showHud} onPointerDown={onDown} onPointerMove={showHud} onPointerUp={onUp}>
    <video ref={bind} src={src} poster={exercise.thumbnailUrl ?? undefined} autoPlay muted={muted} loop playsInline disablePictureInPicture controlsList="nofullscreen"
      onPlay={() => setPaused(false)} onPause={() => setPaused(true)}
      onLoadedMetadata={event => setDuration(windowOf(event.currentTarget).length)}
      onDurationChange={event => setDuration(windowOf(event.currentTarget).length)}
      onTimeUpdate={event => { if (!dragging.current) setTime(Math.max(0, event.currentTarget.currentTime - start)); }}/>
    <div className="mf-ex-hud" aria-hidden={!hud}>
      {wide && <button type="button" className="mf-ex-ico mf-ex-close" aria-label={t.close} onClick={onClose}><X size={20}/></button>}
      <button type="button" className="mf-ex-toggle" aria-label={paused ? tt.resume : tt.pause} onClick={togglePlay}>
        {paused ? <Play size={28} fill="currentColor"/> : <Pause size={28}/>}
      </button>
      <div className="mf-ex-bar">
        <button type="button" className="mf-ex-ico" aria-label={paused ? tt.resume : tt.pause} onClick={togglePlay}>
          {paused ? <Play size={16} fill="currentColor"/> : <Pause size={16}/>}
        </button>
        <span className="mf-ex-time">{clock(time)} / {clock(duration)}</span>
        <input type="range" min={0} max={Math.max(duration, 0.01)} step={0.05} value={Math.min(time, duration)} disabled={duration <= 0}
          aria-label={tt.elapsed} style={{ '--pct': pct } as CSSProperties}
          onPointerDown={() => { dragging.current = true; }}
          onPointerUp={() => { dragging.current = false; }}
          onPointerCancel={() => { dragging.current = false; }}
          onChange={event => seek(Number(event.currentTarget.value))}/>
        <button type="button" className="mf-ex-ico" aria-label={muted ? tt.soundOff : tt.soundOn} aria-pressed={!muted} onClick={toggleMute}>
          {muted ? <VolumeX size={16}/> : <Volume2 size={16}/>}
        </button>
        <button type="button" className="mf-ex-ico" aria-label={wide ? tt.adaptive.exitFullscreen : tt.adaptive.fullscreen} aria-pressed={wide} onClick={toggleWide}>
          <Maximize size={16}/>
        </button>
      </div>
    </div>
  </div>;
}
