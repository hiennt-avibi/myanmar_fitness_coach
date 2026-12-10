'use client';
// XP / level and today's mission on Today (owner request 2026-12-03: they left the Progress tab in the prototype, the
// owner wants them on Home). Same data as the gamification summary; v3 cards in the Home style.
import { useEffect, useId, useState } from 'react';
import { CheckCircle2, ChevronRight, Moon } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { useGameLanguage } from '@/shared/game-language';
import { gameApi } from '@/shared/game-client';
import type { gameSummary } from '@/server/gamification';

type Summary = Awaited<ReturnType<typeof gameSummary>>;
const XP_PER_LEVEL = 250;
// design (mingalar-fit-screens.html Home): gold gradient star and trophy with little faces, drawn inline
const GOLD_EDGE = '#ff9a12'; // #ffb020 mixed 55% with the orange #ff7e00 (top stop: 55% with white)
function Gold({ id }: { id: string }) {
  return <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd484"/><stop offset=".5" stopColor="#ffb020"/><stop offset="1" stopColor={GOLD_EDGE}/></linearGradient></defs>;
}
function LevelStar() {
  const id = useId();
  return <svg width="36" height="36" viewBox="0 0 40 40" style={{ overflow: 'visible' }}><Gold id={id}/>
    <polygon points="20,6 24.58,14.69 34.27,16.36 27.42,23.41 28.82,33.13 20,28.8 11.18,33.13 12.58,23.41 5.73,16.36 15.42,14.69" fill={`url(#${id})`} stroke={GOLD_EDGE} strokeWidth="3.5" strokeLinejoin="round"/>
    <path d="M12.5 17.5 L15 13.8" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round"/>
    <rect x="15.6" y="19" width="2.8" height="4.6" rx="1.4" fill="#05070c" fillOpacity=".85"/><rect x="21.6" y="19" width="2.8" height="4.6" rx="1.4" fill="#05070c" fillOpacity=".85"/>
    <path d="M32 3 L33.1 6.9 L37 8 L33.1 9.1 L32 13 L30.9 9.1 L27 8 L30.9 6.9 Z" fill="#fff"/>
  </svg>;
}
function MissionTrophy() {
  const id = useId(), f = `url(#${id})`;
  return <svg width="36" height="36" viewBox="0 0 40 40" style={{ overflow: 'visible' }}><Gold id={id}/>
    <path d="M11.5 10 H8.5 C8.5 15.5 10.5 18.5 14 19.5" fill="none" stroke={GOLD_EDGE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M28.5 10 H31.5 C31.5 15.5 29.5 18.5 26 19.5" fill="none" stroke={GOLD_EDGE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <rect x="18" y="24" width="4" height="6" fill={GOLD_EDGE}/>
    <rect x="12" y="29.5" width="16" height="6" rx="3" fill={f} stroke={GOLD_EDGE} strokeWidth="1.5"/>
    <path d="M11.5 7 H28.5 V15 C28.5 21 25 25 20 25 C15 25 11.5 21 11.5 15 Z" fill={f} stroke={GOLD_EDGE} strokeWidth="3" strokeLinejoin="round"/>
    <rect x="9.5" y="4.5" width="21" height="4.5" rx="2.25" fill={f} stroke={GOLD_EDGE} strokeWidth="1.5"/>
    <path d="M14 11 V14.5 C14 16 14.4 17.2 15.2 18.2" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.8" strokeLinecap="round"/>
    <rect x="16.2" y="12" width="2.6" height="4.4" rx="1.3" fill="#05070c" fillOpacity=".85"/><rect x="21.2" y="12" width="2.6" height="4.4" rx="1.3" fill="#05070c" fillOpacity=".85"/>
  </svg>;
}

export function HomeGame() {
  const t = useGameLanguage(); const { data, go, openWorkout } = useApp();
  const [game, setGame] = useState<Summary | null>(null);
  useEffect(() => { let live = true; gameApi<Summary>('summary').then(g => { if (live) setGame(g); }).catch(() => {}); return () => { live = false; }; }, [data.stats.completed]);
  if (!game) return null;
  const level = Math.floor(game.xp / XP_PER_LEVEL) + 1, into = game.xp % XP_PER_LEVEL;
  const kind = game.mission.kind, resting = ['rest', 'recovery', 'transition', 'protected'].includes(kind), done = kind === 'complete';
  const title = done ? t.doneMission : kind === 'recovery' ? t.recoveryMission : resting ? t.restMission : t.trainMission;
  const act = () => data.activeSession ? openWorkout(data.activeSession.id) : go('myplan');
  return <div className="mf-hgame">
    <div className="mf-hxp" role="group" aria-label={`${t.level} ${level}, ${into} / ${XP_PER_LEVEL} ${t.xp}`} style={{ cursor: 'default' }}>
      {/* design: star, "Level N" over "into / 250 XP", ring with the progress to the next level */}
      <span className="mf-hxp-ico" aria-hidden="true"><LevelStar/></span>
      <span className="mf-hxp-t"><small>{t.level} {level}</small><strong>{into} / {XP_PER_LEVEL} {t.xp}</strong></span>
      <svg className="mf-hxp-ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16"/>{into > 0 && <circle cx="20" cy="20" r="16" className="on" strokeDasharray={`${2 * Math.PI * 16 * into / XP_PER_LEVEL} 200`}/>}</svg>
    </div>
    <button type="button" className={`mf-hmission ${resting ? 'rest' : done ? 'done' : ''}`} onClick={resting || done ? () => go('achievements') : act}>
      <span className="mf-hmission-ico" aria-hidden="true">{resting ? <Moon size={22}/> : done ? <CheckCircle2 size={22}/> : <MissionTrophy/>}</span>
      <span className="mf-hmission-t"><small>{t.mission}</small><strong>{title}</strong><span>{resting ? t.restHint : t.missionHint}</span></span>
      <ChevronRight size={18} aria-hidden="true"/>
    </button>
  </div>;
}
