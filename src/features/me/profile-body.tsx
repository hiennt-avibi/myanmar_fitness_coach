'use client';
import { bodyPlausible } from '@/shared/body-check';
import { BIRTH_YEAR_MIN, HEIGHT_CM, WEIGHT_KG, birthYearMax } from '@/shared/body-limits';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const [busy, setBusy] = useState(false); const [redo, setRedo] = useState(false); const [focus, setFocus] = useState<FocusArea[] | null>(null); const [mounted, setMounted] = useState(false);
  const [edit, setEdit] = useState<'height' | 'birthYear' | 'weight' | 'target' | null>(null);
  const [draft, setDraft] = useState(''); const [draftError, setDraftError] = useState('');
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { void trainingApi<{ bodyPreferences: unknown }>('prefs').then(r => setFocus(readBodyPreferences(r.bodyPreferences).focusAreas)).catch(() => setFocus([])); }, []);

  const male = p?.sex === 'male';
  const risks = RISKS.filter(k => k !== 'pregnancy' || !male);
  const anyRisk = risks.some(k => form.screening[k]);
  const year = new Date().getUTCFullYear();
  const toKg = (v: string) => v === '' ? null : unit === 'lb' ? Number(v) * LB : Number(v);
  const bad = useMemo(() => {
    const num = (v: string, lo: number, hi: number, int = false) => v !== '' && (!Number.isFinite(Number(v)) || Number(v) < lo || Number(v) > hi || (int && !Number.isInteger(Number(v))));
    const kg = (v: string) => { const x = toKg(v); return v !== '' && (x === null || !Number.isFinite(x) || x < WEIGHT_KG.min || x > WEIGHT_KG.max); };
    const h = form.height === '' ? null : Number(form.height), mix = (v: string) => v !== '' && !bodyPlausible(h, toKg(v));
    return { height: num(form.height, HEIGHT_CM.min, HEIGHT_CM.max), birthYear: num(form.birthYear, BIRTH_YEAR_MIN, birthYearMax(year), true), weight: kg(form.weight) || mix(form.weight), target: kg(form.target) || mix(form.target) };
  }, [form, unit, year]);

  if (redo) return <QuickOnboarding/>;

  const goalKey = p?.weightGoal === 'lose' ? 'lose' : p?.goal === 'build_muscle' ? 'muscle' : p?.goal === 'build_strength' ? 'strength' : 'fit';
  const kgNow = toKg(form.weight); const cm = Number(form.height);
  const bmi = cm >= 110 && kgNow && kgNow > 0 ? (kgNow / (cm / 100) ** 2).toFixed(1) : '';

  async function save() {
    if (Object.values(bad).some(Boolean)) { notify(m.invalid, true); return; }
    if (anyRisk && !form.cleared) { notify(m.clearFirst, true); return; }
    setBusy(true);
    try {
      const screening = { ...form.screening, ...(male ? { pregnancy: false } : {}) };
      await trainingApi('profile/body', {
        heightCm: form.height === '' ? null : Number(form.height), birthYear: form.birthYear === '' ? null : Number(form.birthYear),
        weightKg: roundKg(toKg(form.weight)), goalWeightKg: roundKg(toKg(form.target)),
        screening, healthClearance: anyRisk && form.cleared, limitations: form.notes,
      });
      await refresh(); notify(m.saved); go('me');
    } catch (e) { notify(errorText(e, t), true); } finally { setBusy(false); }
  }
  const limits = {
    height: { min: HEIGHT_CM.min, max: HEIGHT_CM.max, unit: 'cm' },
    birthYear: { min: BIRTH_YEAR_MIN, max: birthYearMax(year), unit: '' },
    weight: { min: unit === 'lb' ? Math.ceil(WEIGHT_KG.min / LB) : WEIGHT_KG.min, max: unit === 'lb' ? Math.floor(WEIGHT_KG.max / LB) : WEIGHT_KG.max, unit },
    target: { min: unit === 'lb' ? Math.ceil(WEIGHT_KG.min / LB) : WEIGHT_KG.min, max: unit === 'lb' ? Math.floor(WEIGHT_KG.max / LB) : WEIGHT_KG.max, unit },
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
    const kgBad = (v: string) => { const x = to(v); return v !== '' && (x === null || !Number.isFinite(x) || x < WEIGHT_KG.min || x > WEIGHT_KG.max || !bodyPlausible(next.height === '' ? null : Number(next.height), x)); };
    if (key === 'height') return num(value, 110, 190);
    if (key === 'birthYear') return num(value, BIRTH_YEAR_MIN, birthYearMax(year), true);
    return kgBad(value);
  }
  const chart = data.measurements.slice(0, 30);
  const labels: Record<'height' | 'birthYear' | 'weight' | 'target', string> = {
    height: m.height, birthYear: m.birthYear, weight: m.weight.replace('{u}', unit), target: m.target.replace('{u}', unit),
  };
  const bare = (label: string) => label.replace(/\s*\([^)]*\)/g, '').trim();
  const focusText = (focus ?? []).length ? (focus ?? []).map(a => tt.quiz.details.focus[a]).join(', ') : m.notSet;

  return <section className="me2 me2-body">
    <MeHeader title={m.profileBody} back={() => go('me')} backLabel={m.back}/>
    <article className="me2-card me2-goal">
      <span className="me2-goal-copy"><small>{m.goalCard}</small><strong>{tt.quiz.goals[goalKey]}</strong></span>
      <span className="me2-min" aria-hidden="true"><b>{p?.sessionMinutes ?? 20}</b><small>min</small></span>
      <p className="me2-meta me2-level-row"><span>{m.level}</span> <b className="me2-level">{p?.experience ? t[p.experience] : m.notSet}</b></p>
      <p className="me2-meta me2-focus"><span>{m.focusArea}<b>{focusText}</b></span>
        <button type="button" className="me2-pill me2-editplan" onClick={() => openPlanEdit(go)}><Pencil size={14} aria-hidden="true"/>{m.editPlan}</button></p>
    </article>
    <article className="me2-card me2-weight">
      <div className="me2-weight-top">
        <p><small>{m.currentWeight}</small><span className="me2-figure"><strong>{form.weight || '—'}{form.weight ? <span>{unit}</span> : null}</strong>
          <button type="button" className="me2-pen" aria-label={m.weight.replace('{u}', unit)} onClick={() => openEdit('weight')}><Pencil size={16}/></button></span></p>
        <p className="me2-target"><small>{bare(m.target)}</small><span className="me2-figure"><strong>{form.target || '—'}{form.target ? <span>{unit}</span> : null}</strong>
          <button type="button" className="me2-pen" aria-label={m.target.replace('{u}', unit)} onClick={() => openEdit('target')}><Pencil size={16}/></button></span></p>
      </div>
      {chart.length ? <WeightChart points={chart} targetKg={toKg(form.target)} unit={unit} timeZone={p?.timezone || 'Asia/Yangon'} locale={locale} targetLabel={n => m.chartTarget.replace('{n}', n)}/> : <p className="me2-note">{m.addChart}</p>}
      <div className="me2-facts">
        <button type="button" onClick={() => openEdit('height')}><small>{bare(m.height)}</small><b>{form.height ? `${form.height} cm` : '—'}<Pencil size={14} aria-hidden="true"/></b></button>
        <button type="button" onClick={() => openEdit('birthYear')}><small>{m.birthYear}</small><b>{form.birthYear || '—'}<Pencil size={14} aria-hidden="true"/></b></button>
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
    {mounted && createPortal(<div className="me2-savebar"><button type="button" className="me2-cta" disabled={busy} onClick={() => void save()}>{busy ? m.saving : m.save}</button></div>, document.body)}
  </section>;
}
const roundKg = (v: number | null) => v === null ? null : Math.round(v * 100) / 100;
const LB_PER_KG = 1 / 0.45359237;
function dayKey(iso: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
function shiftDay(key: string, days: number) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}
function WeightChart({ points, targetKg, unit, timeZone, locale, targetLabel }: {
  points: { weightKg: number; recordedAt: string }[]; targetKg: number | null; unit: string; timeZone: string; locale: string;
  targetLabel: (value: string) => string;
}) {
  const show = (kg: number) => Math.round((unit === 'lb' ? kg * LB_PER_KG : kg) * 10) / 10;
  const latestKey = dayKey(points[0].recordedAt, timeZone);
  const todayKey = dayKey(new Date().toISOString(), timeZone);
  const age = Math.round((Date.parse(todayKey) - Date.parse(latestKey)) / 86400000);
  const endKey = latestKey > todayKey || age > 6 ? latestKey : todayKey;
  const days = Array.from({ length: 7 }, (_, index) => shiftDay(endKey, index - 6));
  const byDay = new Map<string, number>();
  for (const point of points) {
    const key = dayKey(point.recordedAt, timeZone);
    if (days.includes(key) && !byDay.has(key)) byDay.set(key, show(point.weightKg));
  }
  const plotted = days.flatMap((key, index) => byDay.has(key) ? [{ index, value: byDay.get(key)! }] : []);
  const shown = plotted.map(point => point.value);
  const scaleValues = [...shown, ...(targetKg == null ? [] : [show(targetKg)])];
  const low = Math.min(...scaleValues), high = Math.max(...scaleValues);
  const pad = Math.max((high - low) * 0.35, 0.8);
  const top = high + pad, bottom = low - pad, span = top - bottom || 1;
  const w = 320, h = 168, left = 36, right = 8, plotTop = 22, plotBottom = 146;
  const x = (index: number) => left + (index / 6) * (w - left - right);
  const y = (value: number) => plotTop + (1 - (value - bottom) / span) * (plotBottom - plotTop);
  const ticks = [0, 1, 2, 3, 4].map(step => top - (span * step) / 4);
  const month = new Intl.DateTimeFormat(locale, { timeZone, month: 'long' }).format(new Date(`${endKey}T12:00:00Z`));
  const last = plotted[plotted.length - 1];
  const targetValue = targetKg == null ? null : show(targetKg);
  const bubble = last ? `${last.value.toFixed(1)}` : '';
  return <svg className="me2-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={month}>
    <text x={w / 2} y="14" textAnchor="middle">{month}</text>
    {ticks.map(tick => <g key={tick}>
      <line x1={left} x2={w - right} y1={y(tick)} y2={y(tick)} className="me2-chart-grid"/>
      <text x={left - 4} y={y(tick) + 3} textAnchor="end">{tick.toFixed(1)}</text>
    </g>)}
    {targetValue != null && <g>
      <line x1={left} x2={w - right} y1={y(targetValue)} y2={y(targetValue)} className="me2-chart-goal"/>
      <text x={left + 4} y={y(targetValue) - 4}>{targetLabel(`${targetValue} ${unit}`)}</text>
    </g>}
    {plotted.length > 1 && <polyline points={plotted.map(point => `${x(point.index)},${y(point.value)}`).join(' ')} className="me2-chart-line"/>}
    {days.map((key, index) => <text key={key} x={x(index)} y={h - 4} textAnchor="middle">{Number(key.slice(8))}</text>)}
    {last && <g>
      <rect className="me2-chart-bubble" x={Math.max(left, Math.min(x(last.index) - 18, w - right - 36))} y={Math.max(18, y(last.value) - 26)} width="36" height="16" rx="8"/>
      <text className="me2-chart-bubble-tx" x={Math.max(left, Math.min(x(last.index) - 18, w - right - 36)) + 18} y={Math.max(18, y(last.value) - 26) + 11} textAnchor="middle">{bubble}</text>
      <circle cx={x(last.index)} cy={y(last.value)} r="5" className="me2-chart-dot"/>
    </g>}
  </svg>;
}
