'use client';
// Guest "Me" and Settings (owner request 2026-12-04): the same Me / Settings layout members see, without a name.
// Device-only settings (language, theme, mobile data) work without an account; anything stored on the account
// (body, schedule, notifications, usage statistics, units & equipment, Google) leads to sign-in. "Sign out" becomes
// "Sign in", and only that (or an account-only row) opens the sign-in page.
import { useEffect, useState } from 'react';
import { BarChart3, Bell, CalendarCheck, ChevronRight, Crown, LogIn, Monitor, Moon, Settings, SlidersHorizontal, Sun, UserRound } from 'lucide-react';
import { useLanguage } from '@/shared/language';
import { setThemeMode, useThemeMode, type ThemeMode } from '@/shared/theme';
import type { Locale } from '@/shared/types';
import { meUi } from '@/locales/me-ui';
import { publicHome } from '@/locales/public-home';
import { MeHeader, Segmented, Switch } from '../me/me-screens';
import { openPlans } from '../billing/use-billing';

type Row = { icon: typeof Bell; title: string; hint: string; open: () => void };
function Rows({ rows, className = 'mf-me-list' }: { rows: Row[]; className?: string }) {
  return <div className={className}>{rows.map(({ icon: Icon, title, hint, open }) => <button type="button" key={title} className="mf-lr" onClick={open}>
    <span className="mf-lr-ic" aria-hidden="true"><Icon size={22}/></span>
    <span className="mf-lr-tx"><strong>{title}</strong><small>{hint}</small></span>
    <ChevronRight className="mf-lr-go" size={16} aria-hidden="true"/>
  </button>)}</div>;
}

function SignInButton({ onClick, label }: { onClick: () => void; label: string }) {
  return <button type="button" className="me2-signin" onClick={onClick}><LogIn size={20} aria-hidden="true"/><span>{label}</span></button>;
}

export function GuestMe({ signIn, settings }: { signIn: () => void; settings: () => void }) {
  const { locale } = useLanguage(); const m = meUi[locale === 'my-MM' ? 'my' : 'en'], x = publicHome[locale === 'my-MM' ? 'my' : 'en'];
  const rows: Row[] = [
    { icon: UserRound, title: m.profileBody, hint: x.needsAccount, open: signIn },
    { icon: CalendarCheck, title: m.schedule, hint: x.needsAccount, open: signIn },
    { icon: Bell, title: m.notifications, hint: x.needsAccount, open: signIn },
    { icon: Settings, title: m.settings, hint: m.settingsHint, open: settings },
  ];
  return <section className="ds-me mf-me mf-guest-me">
    <header className="mf-me-hd">
      <span className="mf-me-av" aria-hidden="true"><UserRound size={40}/></span>
      <h1>{x.guestTitle}</h1>
      <p>{x.guestBody}</p>
    </header>
    <button type="button" className="mf-plan-bn" onClick={() => openPlans()}>
      <span className="mf-plan-bn-ic" aria-hidden="true"><Crown size={22}/></span>
      <span className="mf-plan-bn-tx"><small>{x.packages}</small><strong>{x.prices}</strong><span className="mf-plan-bn-meta">{x.pricesHint}</span></span>
      <span className="mf-plan-bn-cta">{x.see}<ChevronRight size={16} aria-hidden="true"/></span>
    </button>
    <Rows rows={rows}/>
    <SignInButton onClick={signIn} label={x.signIn}/>
  </section>;
}

export function GuestSettings({ back, signIn }: { back: () => void; signIn: () => void }) {
  const { locale, setLocale } = useLanguage(); const theme = useThemeMode();
  const m = meUi[locale === 'my-MM' ? 'my' : 'en'], x = publicHome[locale === 'my-MM' ? 'my' : 'en'];
  return <section className="me2 me2-settings">
    <MeHeader title={m.settings} back={back} backLabel={m.back}/>
    <h2 className="me2-h2">{m.language}</h2>
    <Segmented<Locale> label={m.language} value={locale} onChange={v => v !== locale && setLocale(v)} options={[{ value: 'my-MM', label: 'မြန်မာ', lang: 'my' }, { value: 'en', label: 'English', lang: 'en' }]}/>
    <h2 className="me2-h2">{m.theme}</h2>
    <Segmented<ThemeMode> iconsOnly label={m.theme} value={theme} onChange={setThemeMode} options={[
      { value: 'system', label: m.themes.system, ariaLabel: 'System', icon: <Monitor size={16} aria-hidden="true"/> },
      { value: 'light', label: m.themes.light, ariaLabel: 'Light', icon: <Sun size={16} aria-hidden="true"/> },
      { value: 'dark', label: m.themes.dark, ariaLabel: 'Dark', icon: <Moon size={16} aria-hidden="true"/> },
    ]}/>
    <h2 className="me2-h2">{m.privacy}</h2>
    <div className="me2-card me2-toggles"><LowDataSwitch label={m.lowData}/></div>
    <h2 className="me2-h2">{x.accountSettings}</h2>
    <Rows className="me2-rows" rows={[
      { icon: BarChart3, title: m.usage, hint: x.needsAccount, open: signIn },
      { icon: SlidersHorizontal, title: m.setup, hint: x.needsAccount, open: signIn },
    ]}/>
    <SignInButton onClick={signIn} label={x.signIn}/>
  </section>;
}

// Same device-only preference as the member Settings screen (localStorage key shared, so it carries over after sign-in).
function LowDataSwitch({ label }: { label: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => { try { setOn(localStorage.getItem('mingalar-lowdata') === 'on'); } catch { /* optional */ } }, []);
  return <Switch label={label} checked={on} onChange={v => { setOn(v); try { localStorage.setItem('mingalar-lowdata', v ? 'on' : 'off'); } catch { /* optional */ } }}/>;
}
