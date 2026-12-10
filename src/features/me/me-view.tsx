'use client';
import { useEffect, useState } from 'react';
import { Bell, CalendarCheck, ChevronRight, Crown, Languages, Palette, Settings, Sparkles, UserRound, Zap } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { useLanguage } from '@/shared/language';
import { useThemeMode } from '@/shared/theme';
import { gameApi } from '@/shared/game-client';
import { meUi } from '@/locales/me-ui';
import { openMeScreen } from './me-screens';
import { SignOutRow } from '../profile/sign-out';
import { openPlans, useBilling } from '../billing/use-billing';
import { plansUi } from '@/locales/plans-ui';
import { openPlanSchedule } from '../plan/plan-screen';
import { PrefSheet } from './me-prefs';

// "Me" (owner design 2026-12-03 m0): centred avatar, name, "member since · workouts", and four destinations.
// Progress numbers, streak and achievements live on the Progress tab; sign-out stays on Me.
export function MeView() {
  const { data, go } = useApp(); const { locale } = useLanguage(); const m = meUi[locale === 'my-MM' ? 'my' : 'en'];
  const { name } = splitIdentity(data.user.name, data.user.email);
  const theme = useThemeMode(); const [pref, setPref] = useState<'language' | 'theme' | null>(null);
  const [unread, setUnread] = useState<number | null>(null); const [weekdays, setWeekdays] = useState<number[] | null>(null);
  useEffect(() => {
    let live = true;
    void gameApi<{ items: { readAt: string | null }[] }>('notifications').then(v => { if (live) setUnread(v.items.filter(i => !i.readAt).length); }).catch(() => {});
    void gameApi<{ state: { weekdays: number[] } }>('summary').then(v => { if (live) setWeekdays([...v.state.weekdays].sort((a, b) => a - b)); }).catch(() => {});
    return () => { live = false; };
  }, []);
  const p = data.profile; const w = data.measurements[0]?.weightKg ?? null;
  const unit = p?.weightUnit === 'lb' ? 'lb' : 'kg';
  const body = [p?.heightCm ? `${fmt(p.heightCm)} cm` : '', w ? `${fmt(unit === 'lb' ? w / 0.45359237 : w)} ${unit}` : ''].filter(Boolean);
  const since = memberSince(data.user.createdAt, locale);
  const n = data.stats.completed;
  const rows: { icon: typeof Bell; title: string; hint: string; open: () => void }[] = [
    { icon: UserRound, title: m.profileBody, hint: [...(body.length ? body : [m.addBody]), m.healthCheck].join(' · '), open: () => openMeScreen(go, 'body') },
    { icon: CalendarCheck, title: m.schedule, hint: weekdays === null ? '…' : weekdays.length ? weekdays.map(d => m.days[d]).join(' · ') : m.scheduleNone, open: () => openPlanSchedule(go, 'me') },
    { icon: Bell, title: m.notifications, hint: unread === null ? '…' : unread ? m.unread.replace('{n}', String(unread)) : m.allRead, open: () => go('inbox') },
    { icon: Languages, title: m.language, hint: locale === 'my-MM' ? 'မြန်မာ' : 'English', open: () => setPref('language') },
    { icon: Palette, title: m.theme, hint: m.themes[theme], open: () => setPref('theme') },
    { icon: Settings, title: m.settings, hint: '', open: () => openMeScreen(go, 'settings') },
  ];
  // owner design "Me" / "Me · Premium" (mingalar-fit-screens 2026-12-04): one profile card with the package badge,
  // workouts and the credit balance; Free adds an "Upgrade to Premium" banner; flat rows; a full-width Sign out.
  const { billing } = useBilling(), x = plansUi[locale === 'my-MM' ? 'my' : 'en'];
  const pkg = billing?.packages.find(p => p.id === billing.packageId), premium = !!pkg, c = billing?.credits;
  const nf = (v: number) => new Intl.NumberFormat('en-US').format(v);
  const balanceNote = !c ? '' : pkg && billing?.packageUntil ? x.daysLeft(Math.max(0, Math.ceil((new Date(billing.packageUntil).getTime() - Date.now()) / 86400000))) : c.once ? x.freeLeft(c.free, c.freeDaily) : x.freeToday(c.free, c.freeDaily);
  return <section className="ds-me mf-me mf-me3">
    <article className="mf-me-card">
      <div className="mf-me-id">
        <span className="mf-me-av" role="img" aria-label={name}><span aria-hidden="true">{initials(name)}</span></span>
        <span className="mf-me-who">
          <span className={`mf-me-tier ${premium ? 'premium' : ''}`}>{premium ? <Crown size={14} aria-hidden="true"/> : <Sparkles size={14} aria-hidden="true"/>}{premium ? (locale === 'my-MM' ? pkg!.nameMy : pkg!.nameEn) : x.free}</span>
          <h1>{name}</h1>
          <small>{n === 1 ? m.workout1 : m.workouts.replace('{n}', String(n))}{since ? ` · ${m.memberSince.replace('{date}', since)}` : ''}</small>
          {!premium && c && <small>{c.once ? x.freeOnce(c.freeDaily) : x.freeDaily(c.freeDaily)}</small>}
        </span>
      </div>
      <button type="button" className="mf-me-credits" onClick={() => go('credits')}>
        <span><small>{m.creditsLeft}</small><strong><Zap size={20} aria-hidden="true"/>{c ? nf(c.total) : '–'}</strong>{balanceNote && <small>{balanceNote}</small>}</span>
        <span><small>{m.extraCredits}</small><strong>{c ? nf(c.topup) : '–'}</strong></span>
      </button>
    </article>
    {!premium && <button type="button" className="mf-me-up" onClick={() => openPlans()}>
      <span className="mf-me-up-bg" aria-hidden="true"><i className="mf-me-up-shine"/></span>
      <span className="mf-me-up-ic" aria-hidden="true"><Crown size={20}/></span>
      <span className="mf-me-up-tx"><strong>{m.upgrade}</strong><small>{m.upgradeHint}</small></span>
      <ChevronRight size={18} aria-hidden="true"/>
    </button>}
    <div className="mf-me-rows">
      {rows.map(({ icon: Icon, title, hint, open }, i) => <button type="button" key={title} className={`mf-me-row ${i === 2 ? 'gap' : ''}`} onClick={open}>
        <Icon size={22} aria-hidden="true"/>
        <strong>{title}</strong>{hint && i >= 2 && i < 5 && <em>{hint}</em>}
        <ChevronRight className="mf-lr-go" size={18} aria-hidden="true"/>
      </button>)}
    </div>
    {/* owner request: sign-out stays on Me only */}
    <SignOutRow pill/>
    <PrefSheet kind={pref} close={() => setPref(null)}/>
  </section>;
}

const fmt = (v: number) => String(Math.round(v * 10) / 10);
function memberSince(createdAt: string | undefined, locale: string) {
  if (!createdAt) return '';
  const d = new Date(createdAt); if (Number.isNaN(d.getTime())) return '';
  try { return d.toLocaleDateString(locale === 'my-MM' ? 'my-MM' : 'en-GB', { month: 'short', year: 'numeric', timeZone: 'Asia/Yangon' }); } catch { return String(d.getFullYear()); }
}

/** Phone sign-ups are named "<name> <phone>" and have a placeholder email: show the name and a masked phone. */
export function splitIdentity(fullName: string, email: string) {
  const m = fullName.trim().match(/^(.*?)\s*(\+?\d[\d ]{6,})$/);
  if (m) { const digits = m[2].replace(/\s/g, ''); return { name: m[1] || digits, phone: digits.slice(0, 2) + '•'.repeat(Math.max(0, digits.length - 5)) + digits.slice(-3) }; }
  return { name: fullName.trim() || '–', phone: email.endsWith('.invalid') ? '' : email };
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const raw = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? '?').slice(0, 2);
  return [...raw].slice(0, 2).join('').toUpperCase();
}
