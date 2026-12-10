'use client';
import { useEffect, useRef, useState } from 'react';
import { Scissors, RotateCcw } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { useCmsLanguage } from '@/shared/cms-language';
import { watchTrim } from '@/shared/video-trim';

const r1 = (n: number) => Math.round(n * 10) / 10;

// CMS trim (owner request 2026-12-04): drag both ends to keep e.g. 8 s of a 10 s clip. The file is not changed; the app
// plays and loops only the chosen part. The preview below loops the same window so the owner can check the seam.
export function VideoTrim({ url, poster, start, end, onChange }: { url: string; poster?: string | null; start: number | null; end: number | null; onChange: (start: number | null, end: number | null) => void }) {
  const { tr } = useCmsLanguage(); const video = useRef<HTMLVideoElement | null>(null);
  const [duration, setDuration] = useState(0); const [now, setNow] = useState(0);
  const a = start ?? 0, b = end ?? duration;
  // metadata can arrive before the handlers attach (cached clip): read the duration from the element too
  useEffect(() => { const v = video.current; if (v && v.readyState >= 1 && Number.isFinite(v.duration)) setDuration(r1(v.duration)); }, [url]);
  useEffect(() => { watchTrim(video.current, duration ? { start: a, end: end ?? null } : null); }, [a, end, duration]);
  const set = (s: number, e: number) => {
    const s1 = r1(Math.max(0, s)), e1 = r1(Math.min(duration, e));
    if (e1 - s1 < 1) return;
    onChange(s1 <= 0.05 ? null : s1, e1 >= duration - 0.05 ? null : e1);
    if (video.current) video.current.currentTime = s1;
  };
  return <div className="ds-trim">
    <video ref={video} className="ds-cms-player" key={url} src={url} poster={poster ?? undefined} controls loop muted playsInline preload="metadata"
      onLoadedMetadata={e => setDuration(r1(e.currentTarget.duration || 0))} onDurationChange={e => { const d = e.currentTarget.duration; if (Number.isFinite(d)) setDuration(r1(d)); }} onTimeUpdate={e => setNow(e.currentTarget.currentTime)}/>
    {duration > 1 && <>
      <div className="ds-trim-head"><Scissors size={16} aria-hidden="true"/><strong>{tr('Cắt đoạn lặp')}</strong>
        <span>{tr('Giữ {n} giây').replace('{n}', String(r1(b - a)))} / {duration} s</span></div>
      <Slider min={0} max={duration} step={0.1} minStepsBetweenThumbs={10} value={[a, b]} onValueChange={([s, e]) => set(s, e)} aria-label={tr('Cắt đoạn lặp')}/>
      <div className="ds-trim-times"><span>{tr('Bắt đầu')} {a.toFixed(1)} s</span><span>{tr('Đang phát')} {now.toFixed(1)} s</span><span>{tr('Kết thúc')} {b.toFixed(1)} s</span></div>
      <div className="ds-trim-actions">
        <button type="button" className="ds-btn ds-btn-secondary" onClick={() => set(now, b)}>{tr('Đặt đầu tại đây')}</button>
        <button type="button" className="ds-btn ds-btn-secondary" onClick={() => set(a, now)}>{tr('Đặt cuối tại đây')}</button>
        {(start !== null || end !== null) && <button type="button" className="ds-link" onClick={() => onChange(null, null)}><RotateCcw size={15}/>{tr('Dùng cả video')}</button>}
      </div>
      <p className="ds-support">{tr('Video gốc không bị thay đổi. App chỉ phát và lặp lại đoạn đã chọn; xem thử ở trên để kiểm tra chỗ nối vòng lặp.')}</p>
    </>}
  </div>;
}
