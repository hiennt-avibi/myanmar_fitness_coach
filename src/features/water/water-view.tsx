'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, Minus, Plus, Undo2, UtensilsCrossed } from 'lucide-react';
import { trainingApi } from '@/shared/client';
import { useApp } from '@/shared/app-context';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { FOOD_PRESETS } from '@/shared/energy';
import { buzz } from '@/shared/wake-lock';
import { waterMeals } from '@/locales/water-meals';
import { Modal } from '@/shared/ui';
import { QuickFoodLog } from '../training/quick-log';
import { NutritionView } from '../training/nutrition-view';
import { MealPhoto } from './meal-photo';

type Water = { day: string; totalMl: number; targetMl: number; goalMl: number | null; autoMl: number; weightKg: number | null; workedOut: boolean; entries: { id: string; ml: number; at: string }[]; week: { day: string; ml: number }[] };
type Food = { id: string; meal: string; description: string; kcal: number; proteinG: number };
type Energy = { targetIntake: number | null; protein: [number, number] | null; daily: { intake: number; protein: number }[]; foodsToday: Food[] };
const mealNow = () => { const h = new Date().getHours(); return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack'; };
const fmt = (n: number) => n.toLocaleString('en-US');

// Glass that fills with the day's water. Shape, layers and motion copied from the design "Water & meals" (mg-wc2-cup):
// round tumbler with an elliptic rim and thick base, two waves drifting in opposite directions, a surface ellipse, and
// on every add a splash wave plus three rising bubbles (keyed by the entry count so they replay). Decorative only.
const CUP = 'M12 12C5 36 3 60 9 82C13 98 24 112 44 112C64 112 75 98 79 82C85 60 83 36 76 12';
const CLIP = 'M15 12C9 36 8 58 13 76C16 89 27 100 44 100C61 100 72 89 75 76C80 58 79 36 73 12Z';
const WV1 = 'M0 4Q20 -1 40 4T80 4T120 4T160 4T200 4T240 4V130H0Z', WV2 = 'M0 4Q20 9 40 4T80 4T120 4T160 4T200 4T240 4V130H0Z', WV3 = 'M0 4Q20 -8 40 4T80 4T120 4T160 4T200 4T240 4V130H0Z';
function Glass({ pct, adds }: { pct: number; adds: number }) {
  const gp = Math.min(100, pct), ty = 98 - gp * 0.86;
  return <svg className="wm-glass" viewBox="0 0 88 120" aria-hidden="true">
    <defs><clipPath id="wm-cl"><path d={CLIP}/></clipPath>
      <linearGradient id="wm-gr" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="88"><stop offset="0" stopColor="#0fcdff"/><stop offset="1" stopColor="#0d8df5"/></linearGradient></defs>
    <ellipse cx="44" cy="12" rx="32" ry="6.5" className="wm-rim"/>
    <path d={CUP + 'Z'} className="wm-bd"/>
    {gp > 0 && <g clipPath="url(#wm-cl)"><g className="wm-lv" style={{ transform: `translateY(${ty.toFixed(1)}px)` }}>
      <path className="wm-w2" d={WV2}/><path className="wm-w1" d={WV1}/><path key={`s${adds}`} className="wm-w3" d={WV3}/>
      <ellipse cx="44" cy="4" rx="38" ry="4.5" className="wm-sf"/>
      <g key={`b${adds}`}><circle cx="30" cy="70" r="2" className="wm-b"/><circle cx="48" cy="78" r="1.6" className="wm-b b2"/><circle cx="38" cy="84" r="1.2" className="wm-b b3"/></g>
    </g></g>}
    <path d="M13 80C16 96 27 112 44 112C61 112 72 96 75 80C72 91 61 100 44 100C27 100 16 91 13 80Z" className="wm-base"/>
    <ellipse cx="44" cy="106" rx="14" ry="2.6" className="wm-bs"/>
    <ellipse cx="44" cy="12" rx="28" ry="4.8" className="wm-rim2"/>
    <path d="M13 30C10 46 10 60 14 74" className="wm-hl"/><path d="M76 34C79 48 78 60 75 72" className="wm-hl2"/>
  </svg>;
}

// Water & meals (design 2026-12-04): water card with a filling glass and one-tap adds, then today's meals with quick
// presets and the AI text log. Older extras (meal photo, last 7 days, how the goal is set, eating tips) stay below.
export function WaterView() {
  const tt = useTrainingLanguage(); const u = tt.ux; const { locale } = useLanguage(); const { go } = useApp();
  const c = waterMeals[locale === 'my-MM' ? 'my' : 'en'];
  const [w, setW] = useState<Water | null>(null); const [e, setE] = useState<Energy | null>(null); const [busy, setBusy] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false); const [goalDraft, setGoalDraft] = useState(2500); const [goalError, setGoalError] = useState('');
  const loadEnergy = () => trainingApi<Energy>('energy').then(setE).catch(() => {});
  useEffect(() => { trainingApi<Water>('water').then(setW).catch(() => {}); void loadEnergy(); }, []);
  async function add(ml: number) { setBusy(true); try { setW(await trainingApi<Water>('water', { ml })); buzz(20); } finally { setBusy(false); } }
  async function undo() { setBusy(true); try { setW(await trainingApi<Water>('water/undo', {})); } finally { setBusy(false); } }
  async function addFood(p: (typeof FOOD_PRESETS)[number]) { setBusy(true); try { await trainingApi('energy/food', { meal: mealNow(), description: tt.foods[p.key], kcal: p.kcal, proteinG: p.protein }); buzz(20); await loadEnergy(); } finally { setBusy(false); } }
  async function removeFood(id: string) { setBusy(true); try { await trainingApi('energy/delete', { kind: 'food', id }); await loadEnergy(); } finally { setBusy(false); } }
  function openGoal() {
    if (!w) return;
    const base = w.goalMl ?? w.autoMl;
    setGoalDraft(Math.min(6000, Math.max(1000, Math.round(base / 250) * 250)));
    setGoalError(''); setGoalOpen(true);
  }
  async function saveGoal(goalMl: number | null) {
    if (goalMl !== null && (goalMl < 1000 || goalMl > 6000 || goalMl % 250 !== 0)) { setGoalError(c.goalInvalid); return; }
    setBusy(true); setGoalError('');
    try { setW(await trainingApi<Water>('water/goal', { goalMl })); setGoalOpen(false); } catch { setGoalError(c.goalInvalid); } finally { setBusy(false); }
  }
  const pct = w ? Math.min(100, Math.round(w.totalMl / w.targetMl * 100)) : 0;
  const today = e?.daily.at(-1);
  return <section className="water-view wm">
    <div className="wm-head"><button type="button" className="icon-button" aria-label={c.back} onClick={() => go('home')}><ChevronLeft size={24}/></button><h1>{c.title}</h1></div>
    <section className="wm-card">
      <h2 className="wm-label">{c.water}</h2>
      {!w ? <div className="sk sk-hero"/> : <>
        <div className="wm-top"><div><p className="wm-big"><strong>{new Intl.NumberFormat('en-US').format(w.totalMl)}</strong> <span>{c.of.replace('{n}', new Intl.NumberFormat('en-US').format(w.targetMl))}</span></p>{pct >= 100 && <p className="wm-sub">{u.waterDone}</p>}</div><Glass pct={pct} adds={w.entries.length}/></div>
        {goalOpen && <Modal title={c.editGoal} close={() => setGoalOpen(false)}>
          <div className="wm-goal">
            <label className="wm-goal-lab" htmlFor="wm-goal-in">{c.goalHint}</label>
            <div className="wm-step"><button type="button" aria-label="-250 ml" disabled={busy || goalDraft <= 1000} onClick={() => setGoalDraft(v => Math.max(1000, v - 250))}><Minus size={20} aria-hidden="true"/></button>
              <span className="wm-step-val"><input id="wm-goal-in" type="number" inputMode="numeric" min={1000} max={6000} step={250} value={goalDraft} onChange={ev => setGoalDraft(Number(ev.target.value))}/><span>ml</span></span>
              <button type="button" aria-label="+250 ml" disabled={busy || goalDraft >= 6000} onClick={() => setGoalDraft(v => Math.min(6000, v + 250))}><Plus size={20} aria-hidden="true"/></button></div>
            <p className="wm-note">{c.recommended.replace('{n}', fmt(w.autoMl))}</p>
            {goalError && <p className="error-text" role="alert">{goalError}</p>}
            <div className="wm-goal-act"><button type="button" className="button primary" disabled={busy} onClick={() => void saveGoal(goalDraft)}>{c.saveGoal}</button>
              <button type="button" className="button secondary" disabled={busy} onClick={() => void saveGoal(null)}>{c.useRecommended}</button></div></div></Modal>}
        <p className="wm-note">{c.rule}{c.ruleWorkout}. <button type="button" className="wm-link" onClick={openGoal}>{c.editGoal}</button></p>
        <div className="wm-chips">{[150, 250, 500].map(ml => <button key={ml} type="button" className="wm-chip" disabled={busy} onClick={() => void add(ml)}>+{ml} ml</button>)}
          </div>
        <button type="button" className="wm-undo" disabled={busy || !w.entries.length} onClick={() => void undo()}><Undo2 size={16} aria-hidden="true"/>{u.undo}{w.entries.length ? ` (${w.entries[0].ml} ml)` : ''}</button>
      </>}
    </section>
    <section className="wm-card">
      <span className="wm-ico" aria-hidden="true"><UtensilsCrossed size={20}/></span>
      <h2 className="wm-label">{c.mealsToday}</h2>
      {!e || !today ? <div className="sk sk-row"/> : <>
        <div className="wm-stats"><p><strong>{fmt(today.intake)}</strong><small>{c.ofKcal.replace('{n}', e.targetIntake ? fmt(e.targetIntake) : '—')}</small></p>
          <p><strong>{today.protein}<span> g</span></strong><small>{c.ofProtein.replace('{n}', e.protein ? String(e.protein[0]) : '—')}</small></p></div>
        {e.foodsToday.length === 0 && <p className="wm-empty">{c.noMeals}</p>}
        {e.foodsToday.length > 0 && <ul className="wm-foods">{e.foodsToday.map(f => <li key={f.id}><span><b>{f.description}</b><small>{tt.meals[f.meal as keyof typeof tt.meals] ?? f.meal} · {f.kcal} kcal · {Math.round(f.proteinG)} g</small></span><button type="button" className="wm-rm" disabled={busy} onClick={() => void removeFood(f.id)}>{tt.remove2}</button></li>)}</ul>}
        <QuickFoodLog onSaved={loadEnergy} label={c.logMeal} note={c.aiNote}/>
        <p className="wm-qh">{c.quick}</p>
        <div className="wm-chips" aria-label={c.quick}>{FOOD_PRESETS.slice(0, 6).map(p => <button key={p.key} type="button" className="wm-chip" disabled={busy} onClick={() => void addFood(p)}>{tt.foods[p.key]}</button>)}</div>
      </>}
    </section>
    {e && today && <div className="wm-tips"><NutritionView tipsOnly/></div>}
    <MealPhoto onSaved={loadEnergy}/>
  </section>;
}
