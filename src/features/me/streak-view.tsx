'use client';
import { useEffect, useState } from 'react';
import { Award, Check, ChevronLeft, Moon, Shield, Sparkles } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { useLanguage } from '@/shared/language';
import { useGameLanguage } from '@/shared/game-language';
import { fill } from '@/shared/training-language';
import { trainingApi } from '@/shared/client';
import { Flame as FlameArt, FLAME_LIT_AT } from '../gamification/flame';
import { BeeMessage } from '../gamification/mascot';
import { dailySlogan } from '../gamification/bee-tip';
import { BADGE_IDS } from '@/shared/badges';
import type { GameSummary } from './journey-view';
import { useProgressText } from './journey-view';


// Streak & badges (owner design m3): the gamification content of GameView, restyled in v3.
export function StreakView({ game, back, reload }: { game: GameSummary | null; back: () => void; reload: () => void }) {
  const p = useProgressText(), g = useGameLanguage(), { t: base, locale } = useLanguage(), { go } = useApp();
  const [motivation, setMotivation] = useState<string | null>(null);
  useEffect(() => { let live = true; trainingApi<{ line: string | null }>(`motivation?locale=${locale}`).then(r => { if (live) setMotivation(r.line); }).catch(() => {}); return () => { live = false; }; }, [locale]);
  useEffect(() => { if (!game) reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // next planned training day from the week calendar (today still counts while it is open); changing days lives in Me > Training schedule
  const nextTraining = game?.calendar.find(d => d.day >= game.today && d.kind === 'open') ?? null;
  const wd = (day: string) => (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7;
  return <section className="ds-journey mf-pg mf-pgx">
    <header className="mf-pgx-top"><button type="button" className="mf-pgx-back" onClick={back} aria-label={p.back}><ChevronLeft size={24} aria-hidden="true"/></button><h1 className="mf-pg-title">{p.streakTitle}</h1></header>
    {!game ? <article className="mf-pgx-card mf-pgx-skel" aria-busy="true"/> : <>
      <div className="mf-pgx-sec">
        <h2 className="mf-pgx-h2">{g.habit}</h2>
        <article className="mf-pgx-card mf-pgx-streak">
          <div className="mf-pgx-streak-hd">
            <div className="mf-pgx-streak-tx">
              <span className="mf-pgx-pill"><Sparkles size={14} aria-hidden="true"/>{g[game.tier]}</span>
              <p className="mf-pgx-num"><strong>{game.streak.current}</strong><span>{g.days}</span></p>
            </div>
            <FlameArt count={game.streak.current}/>
          </div>
          <p className="mf-pgx-body">{g.longest}: <b>{game.streak.longest}</b> · {g.trainingWeeks}: <b>{game.streak.weekly}</b></p>
          <p className="mf-pgx-meta mf-pgx-shield"><Shield size={16} aria-hidden="true"/>{game.state.shields} / 2 · {g.shields}</p>
          <BeeMessage state={game.streak.current >= FLAME_LIT_AT ? 'excited' : 'encouraging'} size={48} text={motivation ?? dailySlogan(g.slogans.home, 'home')}/>
          <p className="mf-pgx-meta">{game.streak.current >= FLAME_LIT_AT ? g.flameBurning : fill(g.flameToLight, { n: FLAME_LIT_AT - game.streak.current })}</p>
        </article>
      </div>
      <article className="mf-pgx-card">
        <span className="mf-pgx-h3">{g.weeklyGoal}</span>
        <p className="mf-pgx-goal" aria-label={`${g.weeklyGoal}: ${game.completedWeek}/${game.weeklyGoal}`}>{game.completedWeek} / {game.weeklyGoal}</p>
        <span className="mf-pgx-meta">{g.weeklyCalendar}</span>
        <div className="mf-pgx-strip">{game.calendar.map(d => <div key={d.day} className={`mf-pgx-day kind-${d.kind} ${d.day === game.today ? 'is-today' : ''}`} aria-current={d.day === game.today ? 'date' : undefined}>
          <small>{base.weekdaysShort[wd(d.day)]}</small>
          <span>{d.kind === 'complete' ? <Check size={16} aria-hidden="true"/> : d.kind === 'protected' ? <Shield size={15}/> : ['rest', 'recovery', 'transition'].includes(d.kind) && d.day !== game.today ? <Moon size={15} aria-hidden="true"/> : new Date(d.day + 'T12:00:00Z').getUTCDate()}</span>
        </div>)}</div>
        {nextTraining && <span className="mf-pgx-meta">{fill(p.nextDay, { day: base.weekdaysShort[wd(nextTraining.day)] })}</span>}
      </article>
      <p className="mf-pgx-note">{p.restNote}</p>
      <div className="mf-pgx-sec">
        <div className="mf-pgx-sechd"><h2 className="mf-pgx-h2">{g.achievements}</h2><span className="mf-pgx-meta">{fill(g.badgesEarned, { n: BADGE_IDS.filter(id => game.adminPreview || game.achievements.some(a => a.key === id)).length, total: BADGE_IDS.length })}</span><button type="button" className="mf-pgx-link" onClick={() => go('achievements')}>{base.viewAll}</button></div>
        <div className="mf-pgx-badges">{BADGE_IDS.map(id => { const earned = game.adminPreview || game.achievements.some(a => a.key === id); return <article key={id} className={`mf-pgx-card mf-pgx-badge ${earned ? 'is-earned' : ''}`}>
          <span className="mf-pgx-badge-ic"><Award size={22} aria-hidden="true"/>{earned && <i><Check size={10} aria-hidden="true"/></i>}</span>
          <strong>{g[id]}</strong><span className="mf-pgx-meta">{game.adminPreview ? g.adminPreview : earned ? g.earned : g.locked}</span>
        </article>; })}</div>
      </div>
    </>}
  </section>;
}
