'use client';
import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { useLanguage } from '@/shared/language';
import { fill, useTrainingLanguage } from '@/shared/training-language';
import { trainingApi, weightValue } from '@/shared/client';
import { gameApi } from '@/shared/game-client';
import type { gameSummary } from '@/server/gamification';
import type { historySession, trainingHistory } from '@/server/history';
import { progressUi } from '@/locales/progress-ui';
import { StreakView } from './streak-view';
import { useHideNav } from '@/shared/hide-nav';
import { takeJourneyIntent } from '@/shared/journey-intent';

export type GameSummary = Awaited<ReturnType<typeof gameSummary>>;
type History = Awaited<ReturnType<typeof trainingHistory>>;
type SessionDetail = Awaited<ReturnType<typeof historySession>>;
type Sub = { kind: 'list' } | { kind: 'session'; id: string } | { kind: 'streak' };

export const useProgressText = () => { const { locale } = useLanguage(); return progressUi[locale === 'my-MM' ? 'my' : 'en']; };
/** "Mon, 30 Nov" for a civil day (YYYY-MM-DD), in the UI language. */
export const MY_MONTHS = ['ဇန်နဝါရီ', 'ဖေဖော်ဝါရီ', 'မတ်', 'ဧပြီ', 'မေ', 'ဇွန်', 'ဇူလိုင်', 'ဩဂုတ်', 'စက်တင်ဘာ', 'အောက်တိုဘာ', 'နိုဝင်ဘာ', 'ဒီဇင်ဘာ'];
const MY_DAYS = ['တနင်္ဂနွေ', 'တနင်္လာ', 'အင်္ဂါ', 'ဗုဒ္ဓဟူး', 'ကြာသပတေး', 'သောကြာ', 'စနေ'];
export function dayLabel(day: string, locale: string) {
  const d = new Date(day + 'T12:00:00Z');
  // Chrome's ICU has no Burmese month/day names, so build the provisional Burmese label ourselves.
  if (locale === 'my-MM') return `${MY_DAYS[d.getUTCDay()]}၊ ${MY_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
}
const addDay = (day: string, n: number) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Progress tab (owner design 2026-12-03 g1/g2/m3): this week, streak row, 12-week heatmap, history; session detail and
// streak & badges are local sub-views. Records, body numbers, photos and charts stay reachable via `progress`, not shown here.
export function JourneyView() {
  const { data } = useApp();
  const [sub, setSub] = useState<Sub>(() => takeJourneyIntent() === 'streak' ? { kind: 'streak' } : { kind: 'list' });
  const [game, setGame] = useState<GameSummary | null>(null);
  const [history, setHistory] = useState<History | null>(null), [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); trainingApi<History>('history').then(setHistory).catch(() => setFailed(true)); gameApi<GameSummary>('summary').then(setGame).catch(() => {}); };
  useEffect(load, [data.stats.completed]);
  useEffect(() => { window.scrollTo?.({ top: 0 }); }, [sub]);
  useHideNav(sub.kind !== 'list');
  if (sub.kind === 'session') return <SessionScreen id={sub.id} back={() => setSub({ kind: 'list' })}/>;
  if (sub.kind === 'streak') return <StreakView game={game} reload={load} back={() => setSub({ kind: 'list' })}/>;
  return <ProgressHome game={game} history={history} failed={failed} retry={load} open={setSub}/>;
}

function ProgressHome({ game, history, failed, retry, open }: { game: GameSummary | null; history: History | null; failed: boolean; retry: () => void; open: (s: Sub) => void }) {
  const p = useProgressText(), tt = useTrainingLanguage(), { locale } = useLanguage();
  const goal = game?.weeklyGoal ?? 3, done = game?.completedWeek ?? history?.week.workouts ?? 0;
  const insight = history?.insight ? fill((tt.insights as Record<string, string>)[history.insight.code] ?? '', (history.insight as { values?: Record<string, number> }).values ?? {}) : '';
  return <section className="ds-journey mf-pg mf-pgx">
    <h1 className="mf-pg-title">{p.title}</h1>
    <article className="mf-pgx-card mf-pgx-week">
      <span className="mf-pgx-meta">{p.thisWeek}</span>
      <strong className="mf-pgx-big">{fill(p.weekLine, { done, goal, sets: history?.week.sets ?? 0 })}</strong>
      {insight && <span className="mf-pgx-meta">{insight}</span>}
    </article>
    <button type="button" className="mf-lr mf-pgx-row" onClick={() => open({ kind: 'streak' })} aria-label={p.openStreak}>
      <span className="mf-lr-ic"><Flame size={20} aria-hidden="true"/></span>
      <span className="mf-lr-tx"><strong>{fill(p.weekStreak, { n: game?.streak.weekly ?? 0 })}</strong><small>{fill(p.streakSub, { done, goal })}</small></span>
      <ChevronRight className="mf-lr-go" size={20} aria-hidden="true"/>
    </button>
    {failed ? <article className="mf-pgx-card"><span className="mf-pgx-meta">{p.loadError}</span><button type="button" className="mf-pgx-retry" onClick={retry}>{p.retry}</button></article>
      : !history ? <article className="mf-pgx-card mf-pgx-skel" aria-busy="true"/>
      : <>
        <Heatmap history={history}/>
        <div className="mf-pgx-sec">
          <h2 className="mf-pgx-h2">{p.history}</h2>
          {history.sessions.length === 0 ? <p className="mf-pgx-card mf-pgx-meta">{p.empty}</p>
            : history.sessions.map(s => <button key={s.id} type="button" className="mf-lr mf-pgx-row" onClick={() => open({ kind: 'session', id: s.id })}>
              <span className="mf-lr-ic"><Check size={20} aria-hidden="true"/></span>
              <span className="mf-lr-tx"><strong>{s.title || p.workout}</strong><small>{dayLabel(s.day, locale)} · {s.minutes} {p.min} · {s.sets} {p.sets}</small></span>
              <ChevronRight className="mf-lr-go" size={20} aria-hidden="true"/>
            </button>)}
        </div>
      </>}
  </section>;
}

/** 7 rows (Mon..Sun) × 12 week columns, oldest left; single orange hue, intensity = workouts that day. */
function Heatmap({ history }: { history: History }) {
  const p = useProgressText(), { locale } = useLanguage();
  const total = useMemo(() => Object.values(history.counts).reduce((a, b) => a + b, 0), [history]);
  const cells = Array.from({ length: 7 }, (_, row) => Array.from({ length: 12 }, (_, col) => {
    const day = addDay(history.start, col * 7 + row), n = history.counts[day] ?? 0;
    return { day, n, future: day > history.today };
  })).flat();
  return <article className="mf-pgx-card">
    <span className="mf-pgx-meta">{p.last12}</span>
    <div className="mf-pgx-heat" role="img" aria-label={fill(p.heatmapLabel, { n: total })}>
      {cells.map(c => <i key={c.day} className={c.future ? 'is-future' : c.n >= 2 ? 'l2' : c.n === 1 ? 'l1' : ''} title={c.future ? undefined : fill(p.dayCount, { day: dayLabel(c.day, locale), n: c.n })}/>)}
    </div>
    <div className="mf-pgx-legend" aria-hidden="true"><span>{p.less}</span><i/><i className="l1"/><i className="l2"/><span>{p.more}</span></div>
  </article>;
}

function SessionScreen({ id, back }: { id: string; back: () => void }) {
  const p = useProgressText(), tt = useTrainingLanguage(), { locale } = useLanguage(), { data } = useApp();
  const [s, setS] = useState<SessionDetail | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { let live = true; trainingApi<SessionDetail>(`history/${encodeURIComponent(id)}`).then(v => { if (live) setS(v); }).catch(() => { if (live) setFailed(true); }); return () => { live = false; }; }, [id]);
  const unit = data.profile?.weightUnit ?? 'kg', lang = locale === 'my-MM' ? 'my-MM' : 'en';
  const feel = s?.feeling ? (tt.ux.difficulty as Record<string, string>)[s.feeling] : null;
  const summary = (x: SessionDetail['exercises'][number]) => {
    const parts = x.reps.map((r, i) => r ? String(r) : `${x.seconds[i] ?? 0}${p.sec}`).join(' · ');
    return x.weightKg ? `${parts} × ${Number(weightValue(x.weightKg, unit).toFixed(1))} ${unit}` : parts;
  };
  return <section className="ds-journey mf-pg mf-pgx">
    <header className="mf-pgx-top"><button type="button" className="mf-pgx-back" onClick={back} aria-label={p.back}><ChevronLeft size={24} aria-hidden="true"/></button><h1 className="mf-pg-title">{s ? s.title || p.workout : ''}</h1></header>
    {failed ? <p className="mf-pgx-card mf-pgx-meta">{p.loadError}</p> : !s ? <article className="mf-pgx-card mf-pgx-skel" aria-busy="true"/> : <>
      <p className="mf-pgx-meta mf-pgx-sub">{dayLabel(s.day, locale)}{feel ? ` · ${fill(p.felt, { v: feel })}` : ''}</p>
      <div className="mf-pgx-tiles">
        {[[s.minutes, p.min], [s.exercises.length, p.exercises], [s.sets, p.sets]].map(([v, l]) => <div key={String(l)} className="mf-pgx-tile"><strong>{v}</strong><span>{l}</span></div>)}
      </div>
      <div className="mf-pgx-list">{s.exercises.map(x => <article key={x.exerciseId} className="mf-pgx-card mf-pgx-ex">
        <strong>{x.translations.find(t => t.locale === lang)?.name ?? x.name}</strong><span className="mf-pgx-meta">{summary(x)}</span>
      </article>)}</div>
    </>}
  </section>;
}
