'use client';
import type { ReactNode } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useApp } from '@/shared/app-context';
import { api } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { setThemeMode, useThemeMode, type ThemeMode } from '@/shared/theme';
import { track } from '@/shared/analytics';
import type { Locale } from '@/shared/types';
import { meUi } from '@/locales/me-ui';
import { FlagEnglish, FlagMyanmar } from './settings-screen';

// Language and Theme pickers opened from rows on Me (reference demo 8766: they no longer live behind a Settings row).
export function PrefSheet({ kind, close }: { kind: 'language' | 'theme' | null; close: () => void }) {
  const { data } = useApp(); const { locale, setLocale } = useLanguage(); const theme = useThemeMode();
  const m = meUi[locale === 'my-MM' ? 'my' : 'en'];
  const pickLocale = (next: Locale) => {
    if (next !== locale) { setLocale(next); track({ name: 'language_switched', props: { to: next } }); if (data.profile) void api('preferences', { locale: next }).catch(() => {}); }
    close();
  };
  const pickTheme = (mode: ThemeMode) => { track({ name: 'theme_changed', props: { mode } }); setThemeMode(mode); close(); };
  const option = (key: string, label: string, icon: ReactNode, on: boolean, pick: () => void, lang?: string) =>
    <button key={key} type="button" role="radio" aria-checked={on} className={`mf-pref-opt ${on ? 'on' : ''}`} onClick={pick}>{icon}<span lang={lang}>{label}</span>{on && <Check size={18} aria-hidden="true"/>}</button>;
  return <Sheet open={kind !== null} onOpenChange={o => { if (!o) close(); }}>
    <SheetContent side="bottom" showCloseButton={false} className="mf-qw-sheet mf-pref-sheet" aria-describedby={undefined}>
      <i className="mf-qw-grab" aria-hidden="true"/>
      <SheetTitle className="mf-qw-sheet-t">{kind === 'theme' ? m.theme : m.language}</SheetTitle>
      <div role="radiogroup" aria-label={kind === 'theme' ? m.theme : m.language} className="mf-pref-list">
        {kind === 'language' && <>
          {option('my', 'မြန်မာ', <FlagMyanmar/>, locale === 'my-MM', () => pickLocale('my-MM'), 'my')}
          {option('en', 'English', <FlagEnglish/>, locale === 'en', () => pickLocale('en'), 'en')}
        </>}
        {kind === 'theme' && <>
          {option('system', m.themes.system, <Monitor size={20} aria-hidden="true"/>, theme === 'system', () => pickTheme('system'))}
          {option('light', m.themes.light, <Sun size={20} aria-hidden="true"/>, theme === 'light', () => pickTheme('light'))}
          {option('dark', m.themes.dark, <Moon size={20} aria-hidden="true"/>, theme === 'dark', () => pickTheme('dark'))}
        </>}
      </div>
    </SheetContent>
  </Sheet>;
}
