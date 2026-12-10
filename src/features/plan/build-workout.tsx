'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Loader2, Play, Plus, Search } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { localExercise, trainingApi } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { eligibleExercises } from '@/shared/workout-policy';
import { availableAt } from '@/shared/exercise-place';
import { fill } from '@/shared/training-language';
import { fromKg, MAX_PROGRAMMES, MAX_ROWS, maxWeight, newRow, nameValid, rowErrors, rowsValid, starterRows, toRequestRows, type BuildRow, type SavedProgramme } from '@/shared/build-workout';
import { buildUi } from '@/locales/build-ui';
import type { Exercise } from '@/shared/types';
import { getLocation } from './plan-view';
import { LOCATION_EQUIPMENT, trainingErrorText } from '../training/training-hub';
import { music } from './workout-music';

// Build a workout (reference demo 8766: routineNew). Each exercise is a card with editable Sets / Reps / weight and Remove;
// "Add exercise from the library" picks from the real catalogue; the switch below is Start now or Save as programme.
// Start now creates a normal free workout session (server-verified like any other); Save as programme stores a template
// for this account only. Nothing here awards XP or streaks.
type Mode = 'now' | 'save';

export function BuildWorkout({ weekdays, preset, back, saved }: { weekdays: number[]; preset?: SavedProgramme | null; back: () => void; saved: () => Promise<void> }) {
  const { data, openWorkout, refresh, notify } = useApp(); const { t, locale } = useLanguage(); const tt = useTrainingLanguage();
  const b = buildUi[locale === 'my-MM' ? 'my' : 'en'];
  const unit: 'kg' | 'lb' = data.profile?.weightUnit === 'lb' ? 'lb' : 'kg';
  const location = getLocation(data.profile?.trainingLocation, data.trainingModes);
  const [library, setLibrary] = useState<Exercise[] | null>(null), [failed, setFailed] = useState(false);
  const [rows, setRows] = useState<BuildRow[] | null>(null), [mode, setMode] = useState<Mode>('now'), [name, setName] = useState(preset?.name ?? b.defaultName);
  const [picking, setPicking] = useState(false), [query, setQuery] = useState(''), [busy, setBusy] = useState(false), [touched, setTouched] = useState(false);
  const attempt = useRef<string | null>(null);
  useEffect(() => { let live = true; trainingApi<Exercise[]>('exercises').then(v => { if (live) setLibrary(v); }).catch(() => { if (live) setFailed(true); }); return () => { live = false; }; }, []);
  const label = (e: Exercise) => localExercise(e, locale).name.split('—')[0].trim();
  // same eligibility as the free workout builder: the user's place, equipment, health preferences; no warm-up / cool-down clips
  const choices = useMemo(() => {
    const kit = new Set(LOCATION_EQUIPMENT[location]);
    return eligibleExercises(library ?? [], data.profile ?? { equipment: ['body weight'] }, location)
      .filter(e => availableAt(e, location) && !(e.tags ?? []).some(x => x === 'warmup' || x === 'cooldown') && e.equipment.every(q => kit.has(q)));
  }, [library, data.profile, location]);
  useEffect(() => { if (library && rows === null) setRows(preset ? preset.exercises.map(x => ({ exerciseId: x.exerciseId, sets: String(x.sets), reps: String(x.reps), weight: fromKg(x.targetKg, unit) })) : starterRows(choices.map(e => ({ id: e.id, name: label(e) })), unit)); }, [library]); // eslint-disable-line react-hooks/exhaustive-deps
  const byId = (id: string) => library?.find(e => e.id === id);
  const list = rows ?? [], valid = rowsValid(list, unit), nameOk = mode === 'now' || nameValid(name);
  const update = (id: string, patch: Partial<BuildRow>) => setRows(all => (all ?? []).map(r => r.exerciseId === id ? { ...r, ...patch } : r));
  const field = (r: BuildRow, key: 'sets' | 'reps' | 'weight', text: string, mode_: 'numeric' | 'decimal') => {
    const bad = touched && rowErrors(r, unit)[key];
    return <label className="mf-bd-f"><span>{text}</span><input inputMode={mode_} autoComplete="off" value={r[key]} aria-invalid={bad ? true : undefined}
      onChange={e => update(r.exerciseId, { [key]: e.target.value })} onBlur={() => setTouched(true)}/></label>;
  };
  const problem = (r: BuildRow) => { const e = rowErrors(r, unit); return e.sets ? b.badSets : e.reps ? b.badReps : e.weight ? fill(b.badWeight, { max: maxWeight(unit), u: unit }) : ''; };

  async function submit() {
    setTouched(true);
    if (mode === 'now' && data.activeSession) { openWorkout(data.activeSession.id); return; }
    if (!valid || !nameOk || busy) return;
    setBusy(true);
    try {
      attempt.current ??= crypto.randomUUID(); // a double tap or retry reuses the same request
      if (mode === 'now') {
        music.prime();
        const s = await trainingApi<{ id: string }>('free', { requestId: attempt.current, name: b.workoutName, location, exercises: toRequestRows(list, unit) });
        await refresh(); openWorkout(s.id);
      } else {
        await trainingApi('programmes', { name: name.trim(), exercises: toRequestRows(list, unit) });
        attempt.current = null; notify(b.saved); await saved();
      }
    } catch (e) {
      attempt.current = null;
      notify(e instanceof Error && e.message === 'TOO_MANY_PROGRAMMES' ? fill(b.tooMany, { n: MAX_PROGRAMMES }) : trainingErrorText(e, t, tt) || b.failed);
    } finally { setBusy(false); }
  }

  if (picking) {
    const q = query.trim().toLowerCase(), used = new Set(list.map(r => r.exerciseId));
    const hits = choices.filter(e => !used.has(e.id) && (!q || `${label(e)} ${(e.primaryMuscles ?? []).join(' ')} ${e.equipment.join(' ')}`.toLowerCase().includes(q)));
    return <section className="mf-ps mf-ps-sub mf-bd">
      <header className="mf-ps-bar"><button type="button" className="mf-ps-back" aria-label={b.libraryBack} onClick={() => { setPicking(false); setQuery(''); }}><ChevronLeft size={26}/></button><h1>{b.libraryTitle}</h1></header>
      <label className="mf-bd-search"><Search size={18} aria-hidden="true"/><input type="search" autoFocus value={query} placeholder={b.search} aria-label={b.search} onChange={e => setQuery(e.target.value)}/></label>
      {hits.length ? <ul className="mf-bd-pick">{hits.slice(0, 60).map(e => <li key={e.id}><button type="button" className="mf-bd-pickrow"
        onClick={() => { setRows(all => [...(all ?? []), newRow(e.id)]); setPicking(false); setQuery(''); setTouched(false); }}>
        <span className="mf-ps-thumb sm" style={e.thumbnailUrl ? { backgroundImage: `url(${e.thumbnailUrl})` } : undefined} aria-hidden="true"/>
        <span className="mf-ps-ex-tx"><strong>{label(e)}</strong><small>{[...(e.primaryMuscles ?? []).slice(0, 1).map(m => tt.muscleNames[m as keyof typeof tt.muscleNames] ?? m), ...e.equipment.slice(0, 1).map(q => t.equipmentLabels[q as keyof typeof t.equipmentLabels] ?? q)].join(' · ')}</small></span>
        <Plus size={18} aria-hidden="true"/></button></li>)}</ul> : <p className="mf-ps-muted" role="status">{b.noMatch}</p>}
    </section>;
  }

  return <section className="mf-ps mf-ps-sub mf-bd">
    <header className="mf-ps-bar"><button type="button" className="mf-ps-back" aria-label={b.back} onClick={back}><ChevronLeft size={26}/></button><h1>{b.title}</h1></header>
    {failed ? <p className="error-text" role="alert">{b.failed}</p> : rows === null ? <div className="sk sk-card" role="status" aria-label={b.loading}/> : <>
      <ul className="mf-bd-list">{list.map(r => { const e = byId(r.exerciseId), nm = e ? label(e) : r.exerciseId, err = touched ? problem(r) : '';
        return <li key={r.exerciseId} className="mf-bd-card">
          <div className="mf-bd-top"><strong>{nm}</strong><button type="button" className="mf-bd-remove" aria-label={fill(b.removeNamed, { name: nm })} onClick={() => setRows(all => (all ?? []).filter(x => x.exerciseId !== r.exerciseId))}>{b.remove}</button></div>
          <div className="mf-bd-grid">{field(r, 'sets', b.sets, 'numeric')}{field(r, 'reps', b.reps, 'numeric')}{field(r, 'weight', fill(b.weight, { u: unit }), 'decimal')}</div>
          {err && <p className="error-text" role="alert">{err}</p>}
        </li>; })}</ul>
      {!list.length && <p className="mf-ps-note" role="status">{b.empty}</p>}
      <button type="button" className="mf-bd-link" disabled={list.length >= MAX_ROWS} onClick={() => setPicking(true)}><Plus size={18} aria-hidden="true"/>{b.addFromLibrary}</button>
      <div className="mf-ps-seg mf-bd-seg" role="radiogroup" aria-label={b.choice}>
        {(['now', 'save'] as const).map(m => <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{m === 'now' ? b.startNow : b.saveAs}</button>)}</div>
      {mode === 'save' && <div className="mf-bd-save">
        <label className="mf-ps-field"><span>{b.name}</span><input className="mf-bd-name" value={name} maxLength={60} aria-invalid={touched && !nameOk ? true : undefined} onChange={e => setName(e.target.value)} onBlur={() => setTouched(true)}/></label>
        {touched && !nameOk && <p className="error-text" role="alert">{b.badName}</p>}
        <div className="mf-ps-field"><span id="bd-days">{b.trainingDays}</span>
          <div className="mf-ps-chips wrap" role="group" aria-labelledby="bd-days">{t.weekdaysShort.map((w, i) => <button key={w} type="button" disabled aria-pressed={weekdays.includes(i)} className={`mf-ps-chip ${weekdays.includes(i) ? 'on' : ''}`}>{w}</button>)}</div></div>
        <p className="mf-ps-muted">{b.daysNote}</p></div>}
      <button type="button" className="mf-ps-go mf-bd-go" disabled={busy || !list.length || (mode === 'save' && !nameValid(name))} onClick={() => void submit()}>
        {busy ? <Loader2 className="spin" size={20}/> : mode === 'now' ? <Play size={20}/> : null}<span>{mode === 'now' ? (busy ? b.starting : data.activeSession ? tt.ux.resume : b.start) : b.saveProgramme}</span></button>
    </>}
  </section>;
}
