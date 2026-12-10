'use client';
import { guardPlace, useBilling } from '../billing/use-billing';
import { effectivePlace, enabledPlaces } from '@/shared/training-modes';
import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Crown } from 'lucide-react';
import { useApp, type View } from '@/shared/app-context';
import { trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { useIntakeLanguage } from '@/shared/intake-language';
import { DEFAULT_BODY_PREFERENCES, readBodyPreferences, type BodyPreferences } from '@/shared/body-preferences';
import { dsUi } from '@/locales/ds-ui';
import { NumberPicker } from './number-picker';
import { meUi } from '@/locales/me-ui';
import { Switch } from '../me/me-screens';
import { bodyPlausible } from '@/shared/body-check';
import { BIRTH_YEAR_MIN, HEIGHT_CM, WEIGHT_KG, birthYearMax, clampTo } from '@/shared/body-limits';
import { refreshWithRetry } from '@/shared/retry-refresh';

// Onboarding (design 2026-12-07): nine steps. Birth year, height and weight share one screen and a three-tab control.
// Questions that left the onboarding keep their previous answer or a neutral default.
const STEPS = ['sex', 'year', 'height', 'weight', 'goal', 'level', 'place', 'schedule', 'weekdays', 'health', 'review'] as const;
type BodyTab = 'year' | 'height' | 'weight';
type Step = typeof STEPS[number];
type Goal = 'lose' | 'muscle' | 'strength' | 'fit';
const EMPTY_HEALTH = { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false };
const GYM_EQUIPMENT = ['dumbbell', 'barbell', 'machine', 'cable', 'bench', 'band'];
const DEFAULT_DAYS: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 5], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };

export function QuickOnboarding({ doneView = 'home' }: { doneView?: View }) {
  const { data, refresh, go } = useApp(); const { locale, t } = useLanguage(); const tt = useTrainingLanguage(); const q = tt.quiz, u = useIntakeLanguage();
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'];
  const p = data.profile; const thisYear = new Date().getUTCFullYear();
  const [i, setI] = useState(0), [busy, setBusy] = useState(false), [saved, setSaved] = useState(false), [error, setError] = useState(''), [making, setMaking] = useState(8);
  useEffect(() => { void import('../plan/ai-plan-overlay'); }, []);
  useEffect(() => {
    if (!busy) return;
    let dead = false, timer = 0;
    const poll = async () => {
      const job = await trainingApi<{ status: string; progress: number } | null>('plan/ai-job').catch(() => null);
      if (dead) return;
      if (job && job.progress > 0) setMaking(job.progress);
      else setMaking(n => Math.min(92, n + 7));
      if (!job || job.status === 'running') timer = window.setTimeout(poll, 700);
    };
    void poll();
    return () => { dead = true; clearTimeout(timer); };
  }, [busy]);
  const [birthYear, setBirthYear] = useState(clampTo(p?.birthYear ?? thisYear - 30, BIRTH_YEAR_MIN, birthYearMax(thisYear)));
  const [height, setHeight] = useState(clampTo(p?.heightCm ?? 165, HEIGHT_CM.min, HEIGHT_CM.max));
  const [weight, setWeight] = useState(clampTo(data.measurements[0]?.weightKg ?? 65, WEIGHT_KG.min, WEIGHT_KG.max));
  const [sex, setSex] = useState<'male' | 'female' | 'unspecified' | null>(p?.sex as 'male' | 'female' | 'unspecified' ?? null);
  const [goal, setGoal] = useState<Goal | null>(p?.intakeVersion === 1 ? p.weightGoal === 'lose' ? 'lose' : p.goal === 'build_muscle' ? 'muscle' : p.goal === 'build_strength' ? 'strength' : 'fit' : null);
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced' | null>(p?.experience ?? null);
  const places = enabledPlaces(data.trainingModes), gymLocked = useBilling().locked('gym');
  const [place, setPlace] = useState<'home' | 'gym' | null>(places.length === 1 ? places[0] : p?.intakeVersion === 1 ? effectivePlace(p.trainingLocation ?? 'home', data.trainingModes) : null);
  const [days, setDays] = useState<number | null>(p?.intakeVersion === 1 ? p.daysPerWeek : null);
  const [minutes, setMinutes] = useState<number | null>(p?.intakeVersion === 1 ? p.sessionMinutes ?? null : null);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [screening, setScreening] = useState({ ...EMPTY_HEALTH, ...p?.screening });
  const [healthAnswered, setHealthAnswered] = useState(false), [cleared, setCleared] = useState(false), [gear, setGear] = useState<string[]>([]);
  const m = meUi[locale === 'my-MM' ? 'my' : 'en'];
  const risky = screening.heart || screening.chestPain || screening.dizziness || screening.pregnancy;
  const [bodyPreferences] = useState<BodyPreferences>(() => readBodyPreferences((p as { bodyPreferences?: unknown })?.bodyPreferences ?? DEFAULT_BODY_PREFERENCES));
  const step: Step = STEPS[i];
  const age = thisYear - birthYear;
  const bodyOk = bodyPlausible(height, weight);
  const valid = step === 'sex' ? !!sex : step === 'goal' ? !!goal : step === 'level' ? !!level : step === 'place' ? !!place
    : step === 'schedule' ? !!days && !!minutes : step === 'weekdays' ? weekdays.length === days : step === 'health' ? healthAnswered && (!risky || cleared) : step === 'weight' || step === 'review' ? bodyOk : true;
  const titles: Record<Step, string> = { sex: ds.onbSex, year: ds.onbAge, height: ds.onbHeight, weight: ds.onbWeight, goal: ds.onbGoal, level: ds.onbLevel, place: ds.onbPlace, schedule: ds.onbSchedule, weekdays: ds.onbDays, health: ds.onbHealth, review: ds.onbReview };
  const errorMessage = !error ? '' : saved ? u.savedReconnect : error === 'GOAL_BMI_TOO_LOW' ? u.lowWeightGoal : error === 'BODY_IMPLAUSIBLE' ? ds.bodyImplausible : error === 'HEALTH_REVIEW_REQUIRED' ? u.reviewRequired : error === 'UNAUTHORIZED' ? u.sessionExpired : error === 'INVALID_ORIGIN' ? u.retryConnection : error === 'INVALID_INPUT' ? u.checkAnswers : u.saveError;
  const goTo = (n: number) => setI(n);
  function next() {
    // picking how many days pre-fills a sensible spread; the user can change it on the next step
    if (step === 'schedule' && days && weekdays.length !== days) setWeekdays(DEFAULT_DAYS[days] ?? []);
    goTo(i + 1);
  }
  function back() { goTo(i - 1); }
  async function finish() {
    if (busy) return; setBusy(true); setError('');
    try {
      // once the answers are saved the plan exists on the server: only the follow-up read is retried, never the save
      if (!saved) await trainingApi('intake', { locale, heightCm: height, weightKg: weight, age, sex,
        goal: goal === 'muscle' ? 'build_muscle' : goal === 'strength' ? 'build_strength' : 'general_fitness',
        weightGoal: goal === 'lose' ? 'lose' : goal === 'muscle' ? 'gain' : 'maintain', experience: level,
        activityLevel: (p?.activityLevel as 'sedentary' | 'light' | 'active' | undefined) ?? 'light', trainingLocation: place,
        equipment: place === 'home' ? ['body weight'] : ['body weight', ...(gear.length ? gear : p?.equipment?.filter(e => e !== 'body weight').length ? p.equipment.filter(e => e !== 'body weight') : GYM_EQUIPMENT)],
        daysPerWeek: days, sessionMinutes: minutes, weekdays, limitations: p?.limitations ?? '',
        weightUnit: p?.weightUnit ?? 'kg', distanceUnit: p?.distanceUnit ?? 'km', timezone: p?.timezone ?? 'Asia/Yangon',
        screening, healthClearance: risky && cleared, bodyPreferences });
      setSaved(true);
      try { localStorage.setItem('mingalar-location', place!); } catch { /* optional */ }
      await refreshWithRetry(() => refresh(true)); go(doneView);
    } catch (e) { setError(e instanceof Error ? e.message : 'REQUEST_FAILED'); }
    finally { setBusy(false); }
  }
  const pills = <T extends string | number,>(values: readonly T[], selected: T | null, choose: (v: T) => void, label: (v: T) => string, cls = '') => <div className={`ob-pills ${cls}`}>{values.map(v => <button type="button" key={String(v)} className={`ob-pill ${selected === v ? 'on' : ''}`} aria-pressed={selected === v} onClick={() => choose(v)}>{label(v)}</button>)}</div>;
  const sexImg = { male: '/images/onboarding/male.webp', female: '/images/onboarding/female.webp', unspecified: '/images/onboarding/neutral.webp' };
  const health = Object.entries(screening).filter(([, v]) => v).map(([k]) => u.conditions[k as keyof typeof u.conditions]).join(' · ') || u.none;
  const at = (k: Step) => STEPS.indexOf(k);
  const edit = (stepIndex: number) => goTo(stepIndex);
  const overview: [string, string, number][] = [
    [u.sex, sex ? u.sexes[sex] : '', at('sex')], [ds.birthYear, String(birthYear), at('year')], [`${ds.height} (cm)`, `${height} cm`, at('height')], [`${ds.weight} (kg)`, `${weight.toFixed(1)} kg`, at('weight')],
    [ds.onbGoal, goal ? q.goals[goal] : '', at('goal')], [ds.onbLevel, level ? q.levels[level] : '', at('level')], [ds.onbPlace, place ? q.places[place] : '', at('place')],
    [ds.daysPerWeek, String(days ?? ''), at('schedule')], [ds.timePerWorkout, minutes ? `${minutes} ${tt.ux.min}` : '', at('schedule')],
    [ds.trainingDays, weekdays.map(d => ds.weekdaysShort[d]).join(' · '), at('weekdays')], [u.health, health, at('health')],
  ];
  const last = i === STEPS.length - 1;
  return <section className="ob3" data-step={step} data-busy={busy ? '1' : undefined}>
    <div className="ob3-bg" aria-hidden="true"/>
    <div className="ob3-top">{i > 0 ? <button type="button" className="ob3-back" aria-label={tt.ux.back} disabled={busy} onClick={back}><ArrowLeft size={22}/></button> : <span className="ob3-back-space"/>}
      <div className="ob3-progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1}><i style={{ width: `${(i + 1) / STEPS.length * 100}%` }}/></div><small>{i + 1}/{STEPS.length}</small></div>
    <h1 className="ob3-title">{titles[step]}</h1>
    <div className="ob3-body">
      {/* design ob4: both figures are black silhouettes until one is chosen; the chosen one shows the photo and grows */}
      {step === 'sex' && <div className="ob3-sx"><div className="ob3-sx-row" role="group" aria-label={u.sex}>{(['male', 'female'] as const).map(v => <div key={v} className={`ob3-sx-col ${sex === v ? 'on' : ''}`}>
          <img src={sexImg[v]} alt="" aria-hidden="true" draggable={false} onClick={() => setSex(v)}/>
          <button type="button" className={`ob3-gc ${sex === v ? 'on' : ''}`} aria-pressed={sex === v} onClick={() => setSex(v)}>{sex === v && <Check size={16} aria-hidden="true"/>}{u.sexes[v]}</button></div>)}</div>
        <button type="button" className={`ob3-gc ob3-sx-none ${sex === 'unspecified' ? 'on' : ''}`} aria-pressed={sex === 'unspecified'} onClick={() => setSex('unspecified')}>{sex === 'unspecified' && <Check size={16} aria-hidden="true"/>}{u.sexes.unspecified}</button></div>}
      {step === 'year' && <NumberPicker key="by" label={ds.birthYear} value={birthYear} min={BIRTH_YEAR_MIN} max={birthYearMax(thisYear)} step={1} vertical onChange={setBirthYear}/>}
      {step === 'height' && <NumberPicker key="h" label={ds.height} value={height} min={HEIGHT_CM.min} max={HEIGHT_CM.max} step={1} unit="cm" vertical onChange={setHeight}/>}
      {step === 'weight' && <><NumberPicker key="w" label={ds.weight} value={weight} min={WEIGHT_KG.min} max={WEIGHT_KG.max} step={0.1} unit="kg" onChange={setWeight}/>
        {!bodyOk && <p className="ob3-note" role="alert">{ds.bodyImplausible}</p>}</>}
      {step === 'goal' && pills(['lose', 'muscle', 'strength', 'fit'] as const, goal, setGoal, v => q.goals[v], 'col')}
      {step === 'level' && pills(['beginner', 'intermediate', 'advanced'] as const, level, setLevel, v => q.levels[v])}
      {/* design v3 (owner photos 2026-12-04): Home / Gym as two photo cards, like the sex step */}
      {/* design ob8 (demo): Home / Gym chips + one preview photo; gym adds a multi-select equipment block (UI only, trainingLocation stays home|gym) */}
      {step === 'place' && <div className="ob8"><div className="ob8-chips" role="group" aria-label={ds.onbPlace}>{places.map(v => <button type="button" key={v} className={`ob8-chip ${place === v ? 'on' : ''} ${v === 'gym' && gymLocked ? 'locked' : ''}`} aria-pressed={place === v} onClick={() => guardPlace(gymLocked, setPlace)(v)}>{v === 'gym' && gymLocked && <span className="mf-crown-badge"><Crown size={12} aria-hidden="true"/>Premium</span>}{q.places[v]}</button>)}</div>
        <div className="ob8-ph" aria-hidden="true"><img key={place === 'gym' ? 'gym' : 'home'} src={`/images/onboarding/place-${place === 'gym' ? 'gym' : 'home'}.webp`} alt="" draggable={false}/></div>
        {place === 'gym' && <div className="ob8-eq"><h2 className="ob8-eq-t">{ds.onbEquipment}</h2><div className="ob8-chips" role="group" aria-label={ds.onbEquipment}>{GYM_EQUIPMENT.map(k => { const on = gear.includes(k); return <button type="button" key={k} className={`ob8-chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setGear(x => on ? x.filter(y => y !== k) : [...x, k])}>{ds.gearChips[k as keyof typeof ds.gearChips]}</button>; })}</div></div>}</div>}
      {step === 'schedule' && <><p className="ob3-label">{ds.daysPerWeek}</p>{pills([2, 3, 4, 5, 6], days, setDays, String, 'round')}
        <p className="ob3-label">{ds.timePerWorkout}</p>{pills([10, 20, 30, 45], minutes, setMinutes, v => `${v} ${tt.ux.min}`)}</>}
      {step === 'weekdays' && <><div className="ob-pills">{ds.weekdaysShort.map((w, d) => { const on = weekdays.includes(d); return <button type="button" key={w} className={`ob-pill ${on ? 'on' : ''}`} aria-pressed={on} disabled={!on && !!days && weekdays.length >= days} onClick={() => setWeekdays(x => on ? x.filter(y => y !== d) : [...x, d].sort((a, b) => a - b))}>{w}</button>; })}</div>
        <p className="ob3-hint">{ds.pickDays.replace('{n}', String(days ?? 0))} {weekdays.length}/{days}</p></>}
      {step === 'health' && <><div className="ob-pills">{Object.keys(EMPTY_HEALTH).filter(k => k !== 'pregnancy' || sex !== 'male').map(key => { const on = !!screening[key as keyof typeof screening]; return <button type="button" key={key} className={`ob-pill ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => { setScreening(v => ({ ...v, [key]: !on })); setHealthAnswered(true); }}>{u.conditions[key as keyof typeof u.conditions]}</button>; })}
        <button type="button" className={`ob-pill ${healthAnswered && !Object.values(screening).some(Boolean) ? 'on' : ''}`} onClick={() => { setScreening(EMPTY_HEALTH); setHealthAnswered(true); }}>{u.none}</button></div>
        {risky && <><p className="ob3-note" role="note">{m.doctor} {u.reviewRequired}</p><Switch label={m.cleared} checked={cleared} onChange={setCleared}/></>}</>}
      {step === 'review' && <div className="ob3-review">{overview.map(([title, value, n]) => <button type="button" key={title} disabled={busy} onClick={() => edit(n)}><span><strong>{title}</strong><small>{value}</small></span><em>{ds.edit}</em></button>)}</div>}
    </div>
    <div className="ob3-foot">{errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      {busy ? <div className="ob3-mk" role="progressbar" aria-label={q.making} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(making)} aria-valuetext={`${Math.round(making)}%`}><span className="ob3-mk-f" style={{ width: `${making}%` }}><span className="ob3-mk-p">{Math.round(making)}%</span></span></div>
        : <button type="button" className="ob3-next" disabled={!valid} onClick={() => last ? void finish() : next()}>{last ? ds.createPlan : ds.next}</button>}</div>
  </section>;
}
