'use client';
import { bodyPlausible } from '@/shared/body-check';
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Target } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { trainingApi } from '@/shared/client';
import { errorText, useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { readBodyPreferences, type FocusArea } from '@/shared/body-preferences';
import { meUi } from '@/locales/me-ui';
import { QuickOnboarding } from '../onboarding/quick-onboarding';
import { BodyPreferencesEditor } from '../profile/body-preferences-editor';
import { MeHeader, Switch } from './me-screens';

const RISKS = ['heart', 'chestPain', 'dizziness', 'joint', 'medication', 'pregnancy', 'other'] as const;
type Risk = typeof RISKS[number];
const LB = 0.45359237;
const NO_RISK: Record<Risk, boolean> = { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false };

// Profile & body (design 2026-12-03 m1/m2): the single place for body numbers, health check and coach notes.
// Goal / level / focus are edited in the Personal plan and only summarised here.
export function ProfileBody() {
  const { data, refresh, notify, go } = useApp(); const { locale, t } = useLanguage(); const tt = useTrainingLanguage();
  const m = meUi[locale === 'my-MM' ? 'my' : 'en'];
  const p = data.profile; const unit = p?.weightUnit === 'lb' ? 'lb' : 'kg';
  const show = (kg: number | null | undefined) => kg ? String(Math.round((unit === 'lb' ? kg / LB : kg) * 10) / 10) : '';
  const [form, setForm] = useState(() => ({
    height: p?.heightCm ? String(p.heightCm) : '', birthYear: p?.birthYear ? String(p.birthYear) : '',
    weight: show(data.measurements[0]?.weightKg), target: show(p?.goalWeightKg),
    screening: { ...NO_RISK, ...(p?.screening ?? {}) } as Record<Risk, boolean>,
    cleared: !!p?.healthClearance, notes: p?.limitations ?? '',
  }));
  const [busy, setBusy] = useState(false); const [redo, setRedo] = useState(false); const [focus, setFocus] = useState<FocusArea[] | null>(null);
  useEffect(() => { void trainingApi<{ bodyPreferences: unknown }>('prefs').then(r => setFocus(readBodyPreferences(r.bodyPreferences).focusAreas)).catch(() => setFocus([])); }, []);

  const male = p?.sex === 'male';
  const risks = RISKS.filter(k => k !== 'pregnancy' || !male);
  const anyRisk = risks.some(k => form.screening[k]);
  const year = new Date().getUTCFullYear();
  const toKg = (v: string) => v === '' ? null : unit === 'lb' ? Number(v) * LB : Number(v);
  const bad = useMemo(() => {
    const num = (v: string, lo: number, hi: number, int = false) => v !== '' && (!Number.isFinite(Number(v)) || Number(v) < lo || Number(v) > hi || (int && !Number.isInteger(Number(v))));
    const kg = (v: string) => { const x = toKg(v); return v !== '' && (x === null || !Number.isFinite(x) || x < 30 || x > 250); };
    const h = form.height === '' ? null : Number(form.height), mix = (v: string) => v !== '' && !bodyPlausible(h, toKg(v));
    return { height: num(form.height, 120, 230), birthYear: num(form.birthYear, 1930, year - 13, true), weight: kg(form.weight) || mix(form.weight), target: kg(form.target) || mix(form.target) };
  }, [form, unit, year]);

  if (redo) return <QuickOnboarding/>;

  const goalKey = p?.weightGoal === 'lose' ? 'lose' : p?.goal === 'build_muscle' ? 'muscle' : p?.goal === 'build_strength' ? 'strength' : 'fit';
  const summary = [tt.quiz.goals[goalKey], p ? t[p.experience] : '', ...(focus ?? []).map(a => tt.quiz.details.focus[a])].filter(Boolean).join(' · ');

  async function save() {
    if (Object.values(bad).some(Boolean)) { notify(m.invalid, true); return; }
    setBusy(true);
    try {
      const screening = { ...form.screening, ...(male ? { pregnancy: false } : {}) };
      await trainingApi('profile/body', {
        heightCm: form.height === '' ? null : Number(form.height), birthYear: form.birthYear === '' ? null : Number(form.birthYear),
        weightKg: roundKg(toKg(form.weight)), goalWeightKg: roundKg(toKg(form.target)),
        screening, healthClearance: anyRisk && form.cleared, limitations: form.notes,
      });
      await refresh(); notify(m.saved);
    } catch (e) { notify(errorText(e, t), true); } finally { setBusy(false); }
  }
  const field = (key: 'height' | 'birthYear' | 'weight' | 'target', label: string, step = '1') =>
    <label className={`me2-field ${bad[key] ? 'bad' : ''}`}><span>{label}</span>
      <input type="number" inputMode="decimal" step={step} value={form[key]} aria-invalid={bad[key] || undefined} onChange={e => setForm({ ...form, [key]: e.target.value })}/></label>;

  return <section className="me2 me2-body">
    <MeHeader title={m.profileBody} back={() => go('me')} backLabel={m.back}/>
    <p className="me2-intro">{m.bodyIntro}</p>
    <button type="button" className="me2-card me2-goal" onClick={() => go('myplan')}>
      <span className="me2-goal-ic" aria-hidden="true"><Target size={22}/></span>
      <strong>{m.goalCard}</strong>
      <small>{[summary, m.inPlan].filter(Boolean).join(' · ')}</small>
      <ChevronRight className="me2-goal-go" size={18} aria-hidden="true"/>
    </button>
    <div className="me2-grid">
      {field('height', m.height)}{field('birthYear', m.birthYear)}
      {field('weight', m.weight.replace('{u}', unit), '0.1')}{field('target', m.target.replace('{u}', unit), '0.1')}
    </div>
    <fieldset className="me2-health"><legend>{m.health}</legend>
      <div className="me2-chips">
        {risks.map(k => <button type="button" key={k} aria-pressed={form.screening[k]} className={`me2-chip ${form.screening[k] ? 'on' : ''}`} onClick={() => setForm({ ...form, screening: { ...form.screening, [k]: !form.screening[k] } })}>{m.risk[k]}</button>)}
        <button type="button" aria-pressed={!anyRisk} className={`me2-chip ${!anyRisk ? 'none' : ''}`} onClick={() => setForm({ ...form, screening: { ...NO_RISK }, cleared: false })}>{m.none}</button>
      </div>
      {anyRisk && <>
        <p className="me2-note" role="note">{m.doctor}</p>
        <Switch checked={form.cleared} onChange={v => setForm({ ...form, cleared: v })} label={m.cleared}/>
      </>}
    </fieldset>
    <label className="me2-field me2-notes"><span>{m.notes}</span>
      <textarea rows={4} maxLength={1000} placeholder={m.notesPh} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}/></label>
    <button type="button" className="me2-link" onClick={() => setRedo(true)}>{m.redo}</button>
    <details className="me2-more"><summary>{m.bodyGoals}</summary><BodyPreferencesEditor/></details>
    <div className="me2-savebar"><button type="button" className="me2-cta" disabled={busy} onClick={() => void save()}>{busy ? m.saving : m.save}</button></div>
  </section>;
}
const roundKg = (v: number | null) => v === null ? null : Math.round(v * 100) / 100;
