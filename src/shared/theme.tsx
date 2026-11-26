'use client';
import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTrainingLanguage } from '@/shared/training-language';
import { track } from '@/shared/analytics';
// White is the default; saved system/dark preferences remain available.
type Mode = 'system' | 'light' | 'dark';
const KEY = 'mingalar-theme';
export function applyTheme(mode: Mode) {
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
export function ThemeToggle() {
  const tt = useTrainingLanguage();
  const [mode, setMode] = useState<Mode>('light');
  useEffect(() => { try { setMode((localStorage.getItem(KEY) as Mode) || 'light'); } catch { /* optional */ } }, []);
  useEffect(() => {
    applyTheme(mode);
    if (mode !== 'system') return;
    const mq = matchMedia('(prefers-color-scheme: dark)'); const on = () => applyTheme('system');
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on);
  }, [mode]);
  const next: Record<Mode, Mode> = { system: 'light', light: 'dark', dark: 'system' };
  const Icon = mode === 'dark' ? Moon : mode === 'light' ? Sun : Monitor;
  return <button type="button" className="icon-button theme-toggle" aria-label={`${tt.themeLabel}: ${tt.themeModes[mode]}`} title={tt.themeModes[mode]}
    onClick={event => { const m = next[mode]; track({ name: 'theme_changed', props: { mode: m } }); try { localStorage.setItem(KEY, m); } catch { /* optional */ }
      // Theme change: the new colours spread as a circle from the toggle (View Transitions); instant without support.
      const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
      const root = document.documentElement, r = (event.currentTarget as HTMLElement).getBoundingClientRect();
      if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { setMode(m); applyTheme(m); return; }
      root.style.setProperty('--vt-x', `${r.left + r.width / 2}px`); root.style.setProperty('--vt-y', `${r.top + r.height / 2}px`); root.dataset.vt = 'theme';
      const vt = doc.startViewTransition(() => { applyTheme(m); setMode(m); }) as { ready?: Promise<void>; finished: Promise<void> }; vt.ready?.catch(() => {});
      void vt.finished.catch(() => {}).finally(() => { delete root.dataset.vt; }); }}><Icon size={19}/></button>;
}
