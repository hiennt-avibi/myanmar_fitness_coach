'use client';
import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { View } from '@/shared/app-context';

// Me sub-screens share the existing 'profile' view (the navigation shell is owned elsewhere): the Me list stores
// which screen to open, and ProfileView reads it once on mount. Anything else that opens 'profile' gets Profile & body.
export type MeScreen = 'body' | 'settings';
const KEY = 'mingalar-me-screen';
export function openMeScreen(go: (v: View) => void, screen: MeScreen) {
  try { sessionStorage.setItem(KEY, screen); } catch { /* optional */ }
  go('profile');
}
export function peekMeScreen(): MeScreen {
  try { return sessionStorage.getItem(KEY) === 'settings' ? 'settings' : 'body'; } catch { return 'body'; }
}
export function clearMeScreen() { try { sessionStorage.removeItem(KEY); } catch { /* optional */ } }

export function MeHeader({ title, back, backLabel }: { title: string; back: () => void; backLabel: string }) {
  return <header className="me2-hd">
    <button type="button" className="me2-back" onClick={back} aria-label={backLabel}><ChevronLeft size={24} aria-hidden="true"/></button>
    <h1>{title}</h1>
  </header>;
}

export function Switch({ checked, onChange, label, disabled, badge }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; badge?: ReactNode }) {
  return <label className="me2-sw">
    <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)}/>
    <i aria-hidden="true"/><span>{label}</span>{badge}
  </label>;
}

export function Segmented<T extends string>({ value, options, onChange, label, iconsOnly = false }: { value: T; options: { value: T; label: string; lang?: string; icon?: ReactNode; ariaLabel?: string }[]; onChange: (v: T) => void; label: string; iconsOnly?: boolean }) {
  return <div className={`me2-seg ${iconsOnly ? 'is-icons' : ''}`} role="radiogroup" aria-label={label}>
    {options.map(o => <button type="button" role="radio" aria-checked={value === o.value} aria-label={o.ariaLabel ?? o.label} key={o.value} lang={o.lang} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.icon}{iconsOnly ? null : o.label}</button>)}
  </div>;
}
