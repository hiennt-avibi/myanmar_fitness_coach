'use client';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/shared/app-context';
import { trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { planGen } from '@/locales/workout-voice';
import { Mascot } from '../gamification/mascot';

// PT overlay while the server designs the plan with the LLM (first plan after onboarding, next week after the last day).
// Progress comes from the server job; the bar eases toward it and never goes backwards. Generation keeps running on the
// server if the app is closed; the result is shown the next time the app opens.
type Job = { status: 'running' | 'done' | 'failed'; progress: number; stage: string; seen?: boolean; kind: 'first' | 'next' };
/** hold: the user is in a workout (player, summary, feedback); the overlay waits and appears once they leave it. */
export function AiPlanOverlay({ hold = false }: { hold?: boolean }) {
  const { data, go, refresh } = useApp(); const { locale } = useLanguage(); const t = planGen[locale === 'my-MM' ? 'my' : 'en'];
  const [job, setJob] = useState<Job | null>(null), [shown, setShown] = useState(0), [leaving, setLeaving] = useState(false);
  const target = useRef(0), shownRef = useRef(0);
  useEffect(() => { let dead = false, id = 0;
    const poll = async () => { if (document.hidden) { id = window.setTimeout(poll, 2000); return; }
      const j = await trainingApi<Job | null>('plan/ai-job').catch(() => null); if (dead) return;
      setJob(j); if (j) target.current = j.progress;
      id = window.setTimeout(poll, j?.status === 'running' ? 700 : 4000); };
    void poll(); return () => { dead = true; clearTimeout(id); }; }, [data?.profile?.onboarded]);
  // ease the visible number toward the server progress (never backwards)
  useEffect(() => { let raf = 0; const step = () => { const d = target.current - shownRef.current;
      if (d > 0.05) { shownRef.current += Math.max(0.15, d * 0.08); setShown(Math.min(100, shownRef.current)); }
      raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf); }, []);
  useEffect(() => { if (job && job.status !== 'running' && !job.seen) void refresh(); }, [job?.status]);
  const visible = !!job && (job.status === 'running' || !job.seen);
  if (!visible || !job || hold) return null;
  const finished = job.status !== 'running' && shown >= 99;
  const close = async (open: boolean) => { setLeaving(true); await trainingApi('plan/ai-job/seen', {}).catch(() => {});
    setTimeout(() => { setJob(j => j ? { ...j, seen: true } : j); setLeaving(false); if (open) go('myplan'); }, 260); };
  const title = finished ? (job.status === 'done' ? t.done : t.failed) : job.kind === 'next' ? t.nextTitle : t.firstTitle;
  const say = finished ? (job.status === 'done' ? t.doneSay : t.failedSay) : job.kind === 'next' ? t.nextSay : t.firstSay;
  const stage = (t as unknown as Record<string, string>)[job.stage] ?? t.thinking;
  return <div className={`aiplan ${leaving ? 'out' : ''}`} role="dialog" aria-live="polite" aria-label={title}>
    <div className="aiplan-card">
      <div className={`aiplan-pt ${finished ? 'happy' : ''}`}><Mascot state={finished ? 'celebrating' : 'pointing'} size={128} label=""/></div>
      <h2>{title}</h2>
      <p className="aiplan-say">{say}</p>
      <div className="aiplan-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(shown)}><i style={{ transform: `scaleX(${shown / 100})` }}/></div>
      <div className="aiplan-meta"><span>{finished ? '' : stage}</span><strong>{Math.round(shown)}%</strong></div>
      {finished && <div className="aiplan-actions"><button type="button" className="start-bar-go" onClick={() => void close(true)}><span>{t.open}</span></button>
        <button type="button" className="text-button" onClick={() => void close(false)}>{t.later}</button></div>}
    </div>
  </div>;
}
