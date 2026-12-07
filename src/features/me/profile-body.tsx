'use client';
import { bodyPlausible } from '@/shared/body-check';
import { useEffect, useMemo, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { openPlanEdit } from '../plan/plan-screen';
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
  const [edit, setEdit] = useState<'height' | 'birthYear' | 'weight' | 'target' | null>(null);
  const [draft, setDraft] = useState(''); const [draftError, setDraftError] = useState('');
  useEffect(() => { void trainingApi<{ bodyPreferences: unknown }>('prefs').then(r => setFocus(readBodyPreferences(r.bodyPreferences).focusAreas)).catch(() => setFocus([])); }, []);

  const male = p?.sex === 'male';
  const risks = RISKS.filter(k => k !== 'pregnancy' || !male);
  const anyRisk = risks.some(k => form.screening[k]);
  const year = new Date().getUTCFullYear();
  const toKg = (v: string) => v === '' ? null : unit === 'lb' ? Number(v) * LB : Number(v);
  const bad = useMemo(() => {
    const num = (v: string, lo: number, hi: number, int = false) => v !== '' && (!Number.isFinite(Number(v)) || Number(v) < lo || Number(v) > hi || (int && !Number.isInteger(Number(v))));
    const kg = (v: string) => { const x = toKg(v); return v !== '' && (x === null || !Number.isFinite(x) || x < 30 || x > 200); };
    const h = form.height === '' ? null : Number(form.height), mix = (v: string) => v !== '' && !bodyPlausible(h, toKg(v));
    return { height: num(form.height, 120, 190), birthYear: num(form.birthYear, 1940, Math.min(2012, year - 13), true), weight: kg(form.weight) || mix(form.weight), target: kg(form.target) || mix(form.target) };
  }, [form, unit, year]);

  if (redo) return <QuickOnboarding/>;

  const goalKey = p?.weightGoal === 'lose' ? 'lose' : p?.goal === 'build_muscle' ? 'muscle' : p?.goal === 'build_strength' ? 'strength' : 'fit';
  const kgNow = toKg(form.weight); const cm = Number(form.height);
  const bmi = cm >= 120 && kgNow && kgNow > 0 ? (kgNow / (cm / 100) ** 2).toFixed(1) : '';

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
  const limits = {
    height: { min: 120, max: 190, unit: 'cm' },
    birthYear: { min: 1940, max: Math.min(2012, year - 13), unit: '' },
    weight: { min: unit === 'lb' ? Math.ceil(30 / LB) : 30, max: unit === 'lb' ? Math.floor(200 / LB) : 200, unit },
    target: { min: unit === 'lb' ? Math.ceil(30 / LB) : 30, max: unit === 'lb' ? Math.floor(200 / LB) : 200, unit },
  };
  function openEdit(key: 'height' | 'birthYear' | 'weight' | 'target') { setEdit(key); setDraft(form[key]); setDraftError(''); }
  function commitEdit() {
    if (!edit) return;
    if (draft !== '' && badFor(edit, draft)) { const r = limits[edit]; setDraftError(m.rangeError.replace('{min}', String(r.min)).replace('{max}', String(r.max)).replace('{unit}', r.unit)); return; }
    setForm({ ...form, [edit]: draft }); setEdit(null);
  }
  function badFor(key: 'height' | 'birthYear' | 'weight' | 'target', value: string) {
    const next = { ...form, [key]: value };
    const num = (v: string, lo: number, hi: number, int = false) => v !== '' && (!Number.isFinite(Number(v)) || Number(v) < lo || Number(v) > hi || (int && !Number.isInteger(Number(v))));
    const to = (v: string) => v === '' ? null : unit === 'lb' ? Number(v) * LB : Number(v);
    const kgBad = (v: string) => { const x = to(v); return v !== '' && (x === null || !Number.isFinite(x) || x < 30 || x > 200 || !bodyPlausible(next.height === '' ? null : Number(next.height), x)); };
    if (key === 'height') return num(value, 120, 190);
    if (key === 'birthYear') return num(value, 1940, Math.min(2012, year - 13), true);
    return kgBad(value);
  }
  const chart = data.measurements.slice(0, 7).reverse();
  const labels: Record<'height' | 'birthYear' | 'weight' | 'target', string> = {
    height: m.height, birthYear: m.birthYear, weight: m.weight.replace('{u}', unit), target: m.target.replace('{u}', unit),
  };

  return <section className="me2 me2-body">
    <MeHeader title={m.profileBody} back={() => go('me')} backLabel={m.back}/>
    <p className="me2-intro">{m.bodyIntro}</p>
    <article className="me2-card me2-goal">
      <span className="me2-goal-copy"><small>{m.goalCard}</small><strong>{tt.quiz.goals[goalKey]}</strong></span>
      <span className="me2-min" aria-hidden="true"><b>{p?.sessionMinutes ?? 20}</b><small>min</small></span>
      <p className="me2-meta"><span className="me2-level">{m.level}</span> <b>{p ? t[p.experience] : m.notSet}</b></p>
      <p className="me2-meta">{m.focusArea} · {(focus ?? []).length ? (focus ?? []).map(a => tt.quiz.details.focus[a]).join(', ') : m.notSet}</p>
      <button type="button" className="me2-link" onClick={() => openPlanEdit(go)}>{m.editPlan}</button>
    </article>
    <article className="me2-card me2-weight">
      <div className="me2-weight-top">
        <p><small>{m.currentWeight}</small><strong>{form.weight || '—'}</strong><span>{unit}</span>
          <button type="button" className="icon-button" aria-label={m.weight.replace('{u}', unit)} onClick={() => openEdit('weight')}><Pencil size={16}/></button></p>
        <p><small>{m.target.replace('{u}', '')}</small><b>{form.target || '—'}</b>
          <button type="button" className="icon-button" aria-label={m.target.replace('{u}', unit)} onClick={() => openEdit('target')}><Pencil size={16}/></button></p>
      </div>
      {chart.length ? <WeightChart points={chart} target={toKg(form.target)}/> : <p className="me2-note">{m.addChart}</p>}
      <div className="me2-facts">
        <button type="button" onClick={() => openEdit('height')}><small>{m.height}</small><b>{form.height || '—'}</b></button>
        <button type="button" onClick={() => openEdit('birthYear')}><small>{m.birthYear}</small><b>{form.birthYear || '—'}</b></button>
        <p><small>{m.bmi}</small><b>{bmi || '—'}</b></p>
      </div>
      {(!form.height || !form.weight) && <p className="me2-note">{m.bmiNote}</p>}
    </article>
    {edit && <Modal title={labels[edit]} close={() => setEdit(null)}>
      <label className="me2-field"><span>{labels[edit]}</span>
        <input type="number" inputMode="decimal" step={edit === 'birthYear' || edit === 'height' ? '1' : '0.1'} value={draft} onChange={e => { setDraft(e.target.value); setDraftError(''); }}/></label>
      {draftError && <p className="error-text" role="alert">{draftError}</p>}
      <p className="me2-note">{m.clearHint}</p>
      <button type="button" className="me2-cta" onClick={commitEdit}>{m.save}</button>
    </Modal>}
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
function WeightChart({ points, target }: { points: { weightKg: number }[]; target: number | null }) {
  const vals = points.map(p => p.weightKg);
  const lo = Math.min(...vals, target ?? Infinity), hi = Math.max(...vals, target ?? -Infinity), span = hi - lo || 1;
  const w = 280, h = 72;
  const xy = vals.map((v, i) => `${vals.length === 1 ? w / 2 : (i / (vals.length - 1)) * w},${(h - ((v - lo) / span) * (h - 8) - 4).toFixed(1)}`);
  const last = xy[xy.length - 1].split(',');
  const ty = target == null ? null : h - ((target - lo) / span) * (h - 8) - 4;
  return <svg className="me2-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-hidden="true">
    {ty != null && <line x1="0" x2={w} y1={ty} y2={ty} className="me2-chart-goal"/>}
    <polyline points={xy.join(' ')} className="me2-chart-line"/>
    <circle cx={last[0]} cy={last[1]} r="4" className="me2-chart-dot"/>
  </svg>;
}
