'use client';
import { trimOf, trimProps } from '@/shared/video-trim';
import { useEffect, useRef } from 'react';
import { localExercise } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { playbackSource, prefersLightVideo } from '@/shared/video-source';
import type { Exercise } from '@/shared/types';
import { Modal } from '@/shared/ui';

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
    onCloseRef.current();
  }
  useEffect(() => () => stopExerciseVideo(videoRef.current), []);
  useEffect(() => {
    if (!open) return;
    const dialog = document.querySelector<HTMLElement>('dialog:has(.mf-ex-body)');
    if (!dialog) return;
    let startY: number | null = null;
    const down = (event: PointerEvent) => {
      if ((event.target as HTMLElement | null)?.closest('video,button,a,input')) return;
      startY = event.clientY;
    };
    const up = (event: PointerEvent) => {
      if (startY != null && event.clientY - startY > 88) {
        stopExerciseVideo(videoRef.current);
        onCloseRef.current();
      }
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
  const src = playbackSource(exercise.videoUrl, prefersLightVideo());
  const trim = trimProps(trimOf(exercise));
  return <Modal title={name} close={close} align="center">
    <div className="mf-ex-body">
      {src
        ? <div className="mf-ex-frame"><video ref={node => { videoRef.current = node; trim.ref(node); }} src={src} poster={exercise.thumbnailUrl ?? undefined} autoPlay muted loop playsInline controls/></div>
        : <div className="mf-ex-frame is-fallback">{exercise.thumbnailUrl ? <img src={exercise.thumbnailUrl} alt=""/> : null}<p>{tt.noVideo}</p></div>}
    </div>
  </Modal>;
}
