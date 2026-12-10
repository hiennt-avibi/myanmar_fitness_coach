'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { LanguageProvider, useLanguage } from './language';
import { cmsText, type CmsLocale } from './cms-copy';

const Context = createContext<CmsLocale>('my-MM');
const SetContext = createContext<(locale: CmsLocale) => void>(() => {});
export function CmsLanguageProvider({ children }: { children: ReactNode }) {
  const [locale, update] = useState<CmsLocale>('my-MM');
  useEffect(() => { try { const v = localStorage.getItem('mingalar-cms-locale'); if (v === 'en' || v === 'vi-VN') update(v); } catch { /* storage optional */ } }, []);
  const setLocale = (v: CmsLocale) => { update(v); try { localStorage.setItem('mingalar-cms-locale', v); } catch { /* storage optional */ } };
  return <Context.Provider value={locale}><SetContext.Provider value={setLocale}><LanguageProvider storageKey="mingalar-cms-shared-locale"><SharedLanguage/>{children}</LanguageProvider></SetContext.Provider></Context.Provider>;
}
function SharedLanguage() {
  const locale = useContext(Context), { setLocale } = useLanguage();
  useEffect(() => { setLocale(locale === 'en' ? 'en' : 'my-MM'); }, [locale]); // CMS storage never changes the app preference.
  return null;
}
export function useCmsLanguage() {
  const locale = useContext(Context);
  function tr<T>(value: T): T { return (typeof value === 'string' ? cmsText(value, locale) : value) as T; }
  return { locale, tr };
}
export function CmsLanguageSelect() {
  const locale = useContext(Context), setLocale = useContext(SetContext);
  return <select className="cms-language-select" aria-label="CMS language / ဘာသာစကား" value={locale} onChange={e => setLocale(e.target.value as CmsLocale)}>
    <option value="my-MM" lang="my">မြန်မာ</option><option value="en" lang="en">English</option><option value="vi-VN" lang="vi">Tiếng Việt</option>
  </select>;
}
