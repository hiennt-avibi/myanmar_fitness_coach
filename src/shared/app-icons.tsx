import type { ReactNode, SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number | string };
// Original product glyphs: rounded silhouettes with a quiet secondary plane.
// No runtime animation code, filters, external assets or SVG IDs.
const shapes = {
  home: <><path className="icon-plane" d="m3.5 10 8.5-7 8.5 7v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/><path d="m2 10 8.7-7.2a2 2 0 0 1 2.6 0L22 10M4.5 9v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V9"/><path className="icon-detail" d="M9 21v-7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v7"/></>,
  workout: <><rect className="icon-plane" x="3" y="5" width="5" height="14" rx="2"/><rect className="icon-plane" x="16" y="5" width="5" height="14" rx="2"/><rect x="3" y="5" width="5" height="14" rx="2"/><rect x="16" y="5" width="5" height="14" rx="2"/><path d="M8 10h8M8 14h8M1 10v4m22-4v4"/><path className="icon-detail" d="M5.5 8v3m13-3v3"/></>,
  progress: <><path className="icon-plane" d="M4 20V13l5 3 6-9 5 3v10Z"/><path d="M4 4v14a2 2 0 0 0 2 2h14M7 13l3 2 5-8 5 3"/><path className="icon-detail" d="M16 7h4v4"/></>,
  profile: <><path className="icon-plane" d="M4 20v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2Z"/><circle cx="12" cy="6.5" r="4"/><path d="M4 21v-3a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v3"/><path className="icon-detail" d="M9 15.5a5 5 0 0 0 6 0"/></>,
  water: <><path className="icon-plane" d="M12 2.5C10 6 5 10.1 5 14.5a7 7 0 0 0 14 0C19 10.1 14 6 12 2.5Z"/><path d="M12 2.5C10 6 5 10.1 5 14.5a7 7 0 0 0 14 0C19 10.1 14 6 12 2.5Z"/><path className="icon-detail" d="M8 15a4 4 0 0 0 4 4"/><path className="icon-highlight" d="m14 9 1.5 2"/></>,
  streak: <><path className="icon-plane" d="M13 2c1 5-3 6-3 9-1-1-2-2-2-4-4 4-5 7-3 11a8 8 0 0 0 14-1c2-5-1-10-6-15Z"/><path d="M13 2c1 5-3 6-3 9-1-1-2-2-2-4-4 4-5 7-3 11a8 8 0 0 0 14-1c2-5-1-10-6-15Z"/><path className="icon-core" d="M12 12c1 3 4 4 3 6a3 3 0 0 1-6 0c0-2 2-3 3-6Z"/></>,
  week: <><rect className="icon-plane" x="3" y="5" width="18" height="16" rx="4"/><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 2v5m10-5v5M3 10h18"/><path className="icon-detail" d="m8 15 2.5 2.5L16 13"/></>,
  bell: <><path className="icon-plane" d="M5 16c2-2 1-5 2-8a5 5 0 0 1 10 0c1 3 0 6 2 8l1 2H4Z"/><path d="M5 16c2-2 1-5 2-8a5 5 0 0 1 10 0c1 3 0 6 2 8l1 2H4Z"/><path className="icon-detail" d="M9.5 21h5M12 2v1"/></>,
  play: <><path className="icon-plane" d="M7 4.5a1.5 1.5 0 0 1 2.3-1.3l11 7.5a1.5 1.5 0 0 1 0 2.6l-11 7.5A1.5 1.5 0 0 1 7 19.5Z"/><path d="M7 4.5a1.5 1.5 0 0 1 2.3-1.3l11 7.5a1.5 1.5 0 0 1 0 2.6l-11 7.5A1.5 1.5 0 0 1 7 19.5Z"/></>,
} satisfies Record<string, ReactNode>;

function glyph(name: keyof typeof shapes) {
  return function AppIcon({ size = 24, className = '', ...props }: IconProps) {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props} className={`app-icon app-icon-${name} ${className}`}>{shapes[name]}</svg>;
  };
}
export const Home = glyph('home');
export const Dumbbell = glyph('workout');
export const ChartNoAxesCombined = glyph('progress');
export const UserRound = glyph('profile');
export const Droplet = glyph('water');
export const Droplets = glyph('water');
export const Flame = glyph('streak');
export const CalendarCheck = glyph('week');
export const Bell = glyph('bell');
export const Play = glyph('play');
