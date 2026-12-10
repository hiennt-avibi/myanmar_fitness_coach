'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import en from '@/locales/en';
import my from '@/locales/my-MM';
import type { Locale } from './types';
const Context = createContext<{ locale: Locale; setLocale: (locale: Locale) => void; t: typeof en }>({ locale: 'my-MM', setLocale: () => {}, t: my });
export function LanguageProvider({ children, storageKey = 'mingalar-locale' }: { children: ReactNode; storageKey?: string }) {
  const [locale, update] = useState<Locale>('my-MM');
  useEffect(() => { try { const saved = localStorage.getItem(storageKey); if (saved === 'en') update('en'); } catch { /* storage optional */ } }, [storageKey]);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  function setLocale(value: Locale) { update(value); try { localStorage.setItem(storageKey, value); } catch { /* storage optional */ } }
  return <Context.Provider value={{ locale, setLocale, t: locale === 'en' ? en : { ...en, ...my } }}>{children}</Context.Provider>;
}
export function useLanguage() { return useContext(Context); }
export function errorText(error: unknown, t: typeof en) {
  const code = error instanceof Error ? error.message : '';
  const value = t[code as keyof typeof t];
  // unknown codes keep the generic text but show the code, so a report says what actually failed
  return typeof value === 'string' ? value : code && /^[A-Z_]{3,40}$/.test(code) ? `${t.error} (${code})` : t.error;
}
