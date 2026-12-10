'use client';
// Home AI coach card (owner design mingalar-fit-screens.html Home, 2026-12-05): gold-bordered card, sweeping shine, the
// full-body bee standing out of it (3 cross-fading frames) and the Premium crown badge. Shared by Today and the guest Home.
import { ChevronRight, Crown } from 'lucide-react';
import { coachBeeFrames } from '../gamification/mascot-manifest';

export function CoachCard({ title, text, onClick }: { title: string; text?: string | null; onClick: () => void }) {
  return <button type="button" className="mf-coach" onClick={onClick}>
    <span className="mf-coach-bg" aria-hidden="true"><span className="mf-coach-shine"/></span>
    <span className="mf-coach-bee" aria-hidden="true">{coachBeeFrames.map((src, i) => <img key={src} className={`b${i + 1}`} src={src} alt=""/>)}<span className="mf-sp s1"/><span className="mf-sp s2"/></span>
    <span className="mf-coach-t"><strong>{title}<span className="mf-crown-badge" title="Premium"><Crown size={12} aria-hidden="true"/><span>Premium</span></span></strong>{text && <small>{text}</small>}</span>
    <ChevronRight size={18} aria-hidden="true"/>
  </button>;
}
