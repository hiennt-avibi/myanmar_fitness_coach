'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { api, trainingApi } from '@/shared/client';
import { errorText, useLanguage } from '@/shared/language';
import { setThemeMode, useThemeMode, type ThemeMode } from '@/shared/theme';
import { track } from '@/shared/analytics';
import type { Locale } from '@/shared/types';
import { meUi } from '@/locales/me-ui';
import { SignOutRow } from '../profile/sign-out';
import { GoogleLink } from '../profile/google-link';
import { MeHeader, Segmented, Switch } from './me-screens';

const EQUIPMENT = ['body weight', 'dumbbell', 'barbell', 'bench', 'cable', 'band', 'machine'] as const;

// Settings (design 2026-12-03 m4): language, theme, data & privacy, Google sign-in, credits, sign out.
// Units and equipment had no place in the design but were editable on the old profile page, so they live here too.
export function SettingsScreen() {
  const { data, go } = useApp(); const { locale, setLocale } = useLanguage();
  const m = meUi[locale === 'my-MM' ? 'my' : 'en']; const theme = useThemeMode();
  function changeLocale(next: Locale) {
    if (next === locale) return;
    setLocale(next); track({ name: 'language_switched', props: { to: next } });
    if (data.profile) void api('preferences', { locale: next }).catch(() => {});
  }
  return <section className="me2 me2-settings">
    <MeHeader title={m.settings} back={() => go('me')} backLabel={m.back}/>
    <div className="me2-card me2-prefs">
      <div className="me2-pref"><span>{m.language}</span>
        <Segmented<Locale> label={m.language} value={locale} onChange={changeLocale} options={[
          { value: 'my-MM', label: 'မြန်မာ', lang: 'my', ariaLabel: 'Myanmar', icon: <FlagMyanmar/> },
          { value: 'en', label: 'English', lang: 'en', ariaLabel: 'English', icon: <FlagEnglish/> },
        ]}/></div>
      <div className="me2-pref"><span>{m.theme}</span>
        <Segmented<ThemeMode> iconsOnly label={m.theme} value={theme} onChange={v => { track({ name: 'theme_changed', props: { mode: v } }); setThemeMode(v); }}
          options={[
            { value: 'system', label: m.themes.system, ariaLabel: 'System', icon: <Monitor size={16} aria-hidden="true"/> },
            { value: 'light', label: m.themes.light, ariaLabel: 'Light', icon: <Sun size={16} aria-hidden="true"/> },
            { value: 'dark', label: m.themes.dark, ariaLabel: 'Dark', icon: <Moon size={16} aria-hidden="true"/> },
          ]}/></div>
    </div>
    <h2 className="me2-h2">{m.privacy}</h2>
    <div className="me2-card me2-toggles"><LowDataSwitch label={m.lowData}/><UsageSwitch label={m.usage}/></div>
    <TrainingSetup/>
    <div className="me2-google"><GoogleLink/></div>
    <SignOutRow pill/>
  </section>;
}

function Flag({ children, viewBox }: { children: ReactNode; viewBox: string }) {
  return <span className="me2-flag" aria-hidden="true"><svg viewBox={viewBox} width="100%" height="100%" preserveAspectRatio="xMidYMid slice">{children}</svg></span>;
}
function FlagMyanmar() {
  return <Flag viewBox="0 0 60 40">
    <rect width="60" height="13.4" fill="#FECB00"/>
    <rect y="13.3" width="60" height="13.4" fill="#34B233"/>
    <rect y="26.6" width="60" height="13.4" fill="#EA2839"/>
    <polygon points="30,10 32.47,17.6 40.46,17.6 33.99,22.3 36.47,29.9 30,25.2 23.53,29.9 26.01,22.3 19.54,17.6 27.53,17.6" fill="#fff"/>
  </Flag>;
}
function FlagEnglish() {
  return <Flag viewBox="0 0 60 30">
    <rect width="60" height="30" fill="#012169"/>
    <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6"/>
    <path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" strokeWidth="2"/>
    <path d="M30,0 V30 M0,15 H60" stroke="#fff" strokeWidth="10"/>
    <path d="M30,0 V30 M0,15 H60" stroke="#C8102E" strokeWidth="6"/>
  </Flag>;
}

function LowDataSwitch({ label }: { label: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => { try { setOn(localStorage.getItem('mingalar-lowdata') === 'on'); } catch { /* optional */ } }, []);
  return <Switch label={label} checked={on} onChange={v => { setOn(v); try { localStorage.setItem('mingalar-lowdata', v ? 'on' : 'off'); } catch { /* optional */ } }}/>;
}

// Usage statistics opt-out (first-party, names only; turning it off also deletes this user's past events).
function UsageSwitch({ label }: { label: string }) {
  const { data, refresh } = useApp(); const [on, setOn] = useState(!data.profile?.analyticsOptOut); const [busy, setBusy] = useState(false);
  async function change(value: boolean) { setOn(value); setBusy(true); try { await trainingApi('analytics-pref', { optOut: !value }); await refresh(); } catch { setOn(!value); } finally { setBusy(false); } }
  return <Switch label={label} checked={on} disabled={busy} onChange={v => void change(v)}/>;
}

function TrainingSetup() {
  const { data, refresh, notify } = useApp(); const { locale, t } = useLanguage(); const m = meUi[locale === 'my-MM' ? 'my' : 'en'];
  const p = data.profile;
  const [form, setForm] = useState({ weightUnit: p?.weightUnit ?? 'kg', distanceUnit: p?.distanceUnit ?? 'km', equipment: p?.equipment?.length ? p.equipment : ['body weight'] });
  const [busy, setBusy] = useState(false);
  if (!p) return null;
  const dirty = form.weightUnit !== p.weightUnit || form.distanceUnit !== p.distanceUnit || [...form.equipment].sort().join() !== [...p.equipment].sort().join();
  async function save() {
    if (!p) return; setBusy(true);
    try {
      const screening = { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false, ...(p.screening ?? {}) };
      await api('profile', { locale, timezone: p.timezone || 'Asia/Yangon', goal: p.goal, weightGoal: p.weightGoal === 'lose' || p.weightGoal === 'gain' ? p.weightGoal : 'maintain',
        experience: p.experience, daysPerWeek: p.daysPerWeek, limitations: p.limitations ?? '', screening, ...form });
      await refresh(); notify(m.saved);
    } catch (e) { notify(errorText(e, t), true); } finally { setBusy(false); }
  }
  const toggle = (item: string) => setForm(f => ({ ...f, equipment: f.equipment.includes(item) ? f.equipment.filter(x => x !== item) : [...f.equipment, item] }));
  return <details className="me2-card me2-setup"><summary>{m.setup}</summary>
    <div className="me2-setup-row"><span>{m.weightUnit}</span><Segmented<'kg' | 'lb'> label={m.weightUnit} value={form.weightUnit} onChange={v => setForm({ ...form, weightUnit: v })} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}/></div>
    <div className="me2-setup-row"><span>{m.distanceUnit}</span><Segmented<'km' | 'mi'> label={m.distanceUnit} value={form.distanceUnit} onChange={v => setForm({ ...form, distanceUnit: v })} options={[{ value: 'km', label: 'km' }, { value: 'mi', label: 'mi' }]}/></div>
    <p className="me2-sub">{m.equipment}</p>
    <div className="me2-chips">{EQUIPMENT.map(item => <button type="button" key={item} aria-pressed={form.equipment.includes(item)} className={`me2-chip ${form.equipment.includes(item) ? 'on' : ''}`} onClick={() => toggle(item)}>{t.equipmentLabels[item]}</button>)}</div>
    <button type="button" className="me2-cta me2-cta-sm" disabled={busy || !dirty || !form.equipment.length} onClick={() => void save()}>{busy ? m.saving : m.setupSave}</button>
  </details>;
}
