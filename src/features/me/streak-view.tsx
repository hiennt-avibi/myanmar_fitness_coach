'use client';
import { useEffect, useState, type ComponentType, type CSSProperties } from 'react';
import { CalendarCheck, ChevronLeft, Droplet, Flag, Flame, Shield, Sparkles, Trophy } from 'lucide-react';
import { Dumbbell } from '@/shared/app-icons';
import { useLanguage } from '@/shared/language';
import { useGameLanguage } from '@/shared/game-language';
import { fill } from '@/shared/training-language';
import { trainingApi } from '@/shared/client';
import { Flame as FlameArt, FLAME_LIT_AT } from '../gamification/flame';
import { BeeMessage } from '../gamification/mascot';
import { dailySlogan } from '../gamification/bee-tip';
import { BADGE_IDS, type BadgeId } from '@/shared/badges';
import type { GameSummary } from './journey-view';
import { dayLabel, MY_MONTHS, useProgressText } from './journey-view';

// Icon and tone per badge, as in the reference demo (`BdBlk`): tones are CSS variables set in ui-sync-light-b.css.
const BADGE_ART: Record<BadgeId, { icon: ComponentType<{ size?: number }>; tone: string }> = {
  first: { icon: Flag, tone: 'var(--sb-success)' },
  week4: { icon: Flame, tone: 'var(--sb-primary)' },
  ten: { icon: Dumbbell, tone: 'var(--sb-primary)' },
  record: { icon: Trophy, tone: 'var(--sb-warning)' },
  week8: { icon: CalendarCheck, tone: 'var(--sb-primary)' },
  water7: { icon: Droplet, tone: 'var(--sb-primary)' },
};
// Demo order: first, 4-week streak, 10 workouts / new record, 8-week streak, 7 days of water.
const BADGE_ORDER: BadgeId[] = ['first', 'week4', 'ten', 'record', 'week8', 'water7'];
type Medal = 'done' | 'miss' | 'plan' | 'rest';

// Streak & badges (owner design m3, layout of the reference demo `streak`): one streak card, the week as medals,
// a badges card and the rest-day note. Data stays the server's: training-day streak, weekly streak, real calendar kinds.
export function StreakView({ game, back, reload }: { game: GameSummary | null; back: () => void; reload: () => void }) {
  const p = useProgressText(), g = useGameLanguage(), { t: base, locale } = useLanguage();
  const [motivation, setMotivation] = useState<string | null>(null);
  useEffect(() => { let live = true; trainingApi<{ line: string | null }>(`motivation?locale=${locale}`).then(r => { if (live) setMotivation(r.line); }).catch(() => {}); return () => { live = false; }; }, [locale]);
  useEffect(() => { if (!game) reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const wd = (day: string) => (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const monthDay = (day: string) => {
    const d = new Date(day + 'T12:00:00Z');
    return locale === 'my-MM' ? `${MY_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}` : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(d);
  };
  const medal = (kind: string, day: string): Medal => kind === 'complete' ? 'done' : kind === 'missed' || (kind === 'open' && day < (game?.today ?? '')) ? 'miss' : kind === 'open' ? 'plan' : 'rest';
  const medalText: Record<Medal, string> = { done: p.dayDone, miss: p.dayMissed, plan: p.dayPlanned, rest: p.dayRest };
  return <section className="ds-journey mf-pg mf-pgx mf-sb">
    <header className="mf-pgx-top"><button type="button" className="mf-pgx-back" onClick={back} aria-label={p.back}><ChevronLeft size={24} aria-hidden="true"/></button><h1 className="mf-pg-title">{p.streakTitle}</h1></header>
    {!game ? <article className="mf-pgx-card mf-pgx-skel" aria-busy="true"/> : (() => {
      const lit = game.streak.current >= FLAME_LIT_AT;
      // next planned training day from the week calendar (today still counts while it is open); changing days lives in Me > Training schedule
      const nextTraining = game.calendar.find(d => d.day >= game.today && d.kind === 'open') ?? null;
      const trainedToday = game.calendar.some(d => d.day === game.today && d.kind === 'complete');
      const weekly = game.streak.weekly;
      const earnedCount = BADGE_IDS.filter(id => game.adminPreview || game.achievements.some(a => a.key === id)).length;
      const first = game.calendar[0]?.day, last = game.calendar[game.calendar.length - 1]?.day;
      return <>
        <div className="mf-pgx-sec">
          <h2 className="mf-pgx-h2">{g.habit}</h2>
          <article className="mf-pgx-card mf-pgx-streak">
            <div className="mf-pgx-streak-hd">
              <div className="mf-pgx-streak-tx">
                <span className="mf-pgx-pill"><Sparkles size={14} aria-hidden="true"/>{g[game.tier]}</span>
                <p className="mf-pgx-num"><strong>{game.streak.current}</strong><span>{g.days}</span></p>
                <p className="mf-pgx-body">{g.longest}: <b>{game.streak.longest}</b> · {g.trainingWeeks}: <b>{weekly}</b></p>
                <p className="mf-pgx-meta mf-pgx-shield"><Shield size={16} aria-hidden="true"/>{game.state.shields} / 2 · {g.shields}</p>
              </div>
              <FlameArt count={game.streak.current}/>
            </div>
            <BeeMessage state={lit ? 'excited' : 'encouraging'} size={44} text={motivation ?? dailySlogan(g.slogans.home, 'home')}/>
            <p className="mf-sb-next">{!lit ? fill(g.flameToLight, { n: FLAME_LIT_AT - game.streak.current }) : nextTraining ? fill(p.nextDay, { day: base.weekdaysShort[wd(nextTraining.day)] }) : g.flameBurning}</p>
          </article>
        </div>
        <article className="mf-pgx-card mf-sb-week">
          <h3 className="mf-sb-ct">{g.weeklyGoal}</h3>
          <div className="mf-sb-stat"><strong>{game.completedWeek} / {game.weeklyGoal}</strong><span>{g.weeklyCalendar}</span></div>
          {first && last && <p className="mf-sb-range">{monthDay(first)} – {monthDay(last)}</p>}
          <div className="mf-sb-wk" role="list" aria-label={fill(p.weekAria, { done: game.completedWeek, goal: game.weeklyGoal })}>{game.calendar.map(d => {
            const m = medal(d.kind, d.day), now = d.day === game.today;
            return <div key={d.day} role="listitem" className={`mf-sb-d is-${m} ${now ? 'is-now' : ''}`} aria-current={now ? 'date' : undefined}
              aria-label={`${dayLabel(d.day, locale)}, ${d.kind === 'protected' ? p.dayProtected : medalText[m]}${now ? `, ${g.today}` : ''}`}>
              <svg className="mf-sb-m" viewBox="0 0 36 40" aria-hidden="true" focusable="false">
                <path className="mf-sb-mr" d="M11 22L8 38L14 34.5L18 39L18 24Z"/>
                <path className="mf-sb-mr" d="M25 22L28 38L22 34.5L18 39L18 24Z"/>
                <circle className="mf-sb-mo" cx="18" cy="15" r="13"/>
                <circle className="mf-sb-mi" cx="18" cy="15" r="9"/>
                {m === 'done' && <path className="mf-sb-mk" d="M13 15.5L16.5 19L23 12" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>}
              </svg>
              <span className="mf-sb-n" aria-hidden="true">{new Date(d.day + 'T12:00:00Z').getUTCDate()}</span>
            </div>;
          })}</div>
        </article>
        <article className="mf-pgx-card mf-sb-bd">
          <div className="mf-sb-bd-top"><h2>{p.badges}</h2><span>{fill(g.badgesEarned, { n: earnedCount, total: BADGE_IDS.length })}</span></div>
          <div className="mf-sb-bd-grid">{BADGE_ORDER.map(id => {
            const earned = game.adminPreview || game.achievements.some(a => a.key === id), { icon: Icon, tone } = BADGE_ART[id];
            return <div key={id} className={`mf-sb-b ${earned ? 'is-got' : ''}`} style={{ '--bc': tone } as CSSProperties}>
              <span className="mf-sb-bc" aria-hidden="true"><Icon size={32}/></span>
              <span className="mf-sb-bn">{g[id]}</span>
              <span className="sr-only">{game.adminPreview ? g.adminPreview : earned ? g.earned : g.locked}</span>
            </div>;
          })}</div>
        </article>
        {(weekly > 0 || !trainedToday) && <p className="mf-pgx-note">{weekly > 0 ? p.restNote : p.startNote}</p>}
      </>;
    })()}
  </section>;
}
