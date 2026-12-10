'use client';
import { guardPlace, openPlans, useBilling } from '../billing/use-billing';
import { Dumbbell, Home, Play } from '@/shared/app-icons';
import { useEffect, useState } from 'react';
import { ChevronLeft, CalendarCheck, Crown, Check, ChevronDown, ChevronRight, Clock, Compass, LayoutGrid, Loader2, Lock, Pencil, RotateCcw } from 'lucide-react';
import { useApp, type View } from '@/shared/app-context';
import { localExercise, trainingApi } from '@/shared/client';
import { gameApi } from '@/shared/game-client';
import { useIntakeLanguage } from '@/shared/intake-language';
import { errorText, useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { trainingErrorText } from '../training/training-hub';
import type { Exercise } from '@/shared/types';
import { groupOf, groupsOf, type PlanItem, type ProgramKey } from '@/shared/plan';
import { availableAt } from '@/shared/exercise-place';
import { enabledPlaces } from '@/shared/training-modes';
import { DEFAULT_BODY_PREFERENCES, FOCUS_AREAS, readBodyPreferences, toggleFocus, type BodyPreferences } from '@/shared/body-preferences';
import { Modal } from '@/shared/ui';
import { MusicPicker, music } from './workout-music';
import { planLock } from '@/locales/workout-voice';
import { personalUi } from '@/locales/personal-ui';
import { Mascot } from '../gamification/mascot';
import { getLocation, startPlanDay, type Plan, type PlanDayView } from './plan-view';
import { StretchList } from './stretch-list';
import { ProgramsScreen } from './programs-screen';
import { BuildWorkout } from './build-workout';
import type { SavedProgramme } from '@/shared/build-workout';
import { buildUi } from '@/locales/build-ui';
import { useHideNav } from '@/shared/hide-nav';

type PersonalPlan = Plan & { trainingWeekdays?: number[]; bodyPreferences?: BodyPreferences };
type Screen = { kind: 'plan' } | { kind: 'day'; day: number } | { kind: 'edit' } | { kind: 'schedule' } | { kind: 'programs' } | { kind: 'build'; preset: SavedProgramme | null };
type GoalChoice = 'lose' | 'general_fitness' | 'build_strength' | 'build_muscle' | 'improve_endurance';
type Level = 'beginner' | 'intermediate' | 'advanced';
const P = '/images/poster/', B = '/images/banners/';
// Covers per muscle focus (owner poster artwork + banners, same images as the Workouts cards). A plan often repeats
// one split (Full body x3), so each split has several images and the day number picks one: days never look identical.
const ARMS = [P + 'arms.webp', B + 'push.webp'], CHEST = [B + 'chest.webp', B + 'push.webp'], BACK = [B + 'upper.webp', B + 'pull.webp'];
const COVERS: Record<string, string[]> = { push: [B + 'push.webp', P + 'arms.webp'], upper: ARMS, upper_core: [P + 'arms.webp', P + 'core.webp'], arms: ARMS,
  shoulders: [B + 'push.webp', P + 'arms.webp'], chest: CHEST, chest_focus: CHEST, pull: [B + 'pull.webp', B + 'upper.webp'], back: BACK, back_focus: BACK,
  legs: [P + 'legs.webp', B + 'jump.webp'], lower: [P + 'legs.webp', B + 'jump.webp'], core: [P + 'core.webp', B + 'core.webp'], cardio: [P + 'cardio.webp', B + 'hiit.webp', B + 'jump.webp'] };
const FULL = [P + 'full-body.webp', B + 'fullbody.webp', B + 'hiit.webp', B + 'jump.webp'];
// Assign covers across the whole week in day order: each day takes the first image of its split not used yet, so no
// two days share a picture while the split still has unused ones.
const coverFor = (days: { day: number; split: string }[], day: number) => {
  const used = new Set<string>(); let out = FULL[0];
  for (const d of [...days].sort((x, y) => x.day - y.day)) { const list = COVERS[d.split] ?? FULL;
    const pick = list.find(src => !used.has(src)) ?? list[(d.day - 1) % list.length]; used.add(pick); if (d.day === day) { out = pick; break; } }
  return out; };
const MINUTES = [10, 20, 30, 45] as const;

// Personal tab (owner design 2026-12-03 v5): plan name, bee stage card, this week's days as a timeline (today expanded
// with music + Start), day detail with swaps, Edit plan and Training schedule. Locks, Premium plan level and the AI plan
// overlay come from the server plan / app shell as before.
// Me > Training schedule and Streak > Change training days open this same Schedule screen (design: one place for
// training days); back and save return to the screen that opened it.
let pendingReturn: View | null = null;
let pendingEdit = false;
export function openPlanSchedule(go: (v: View) => void, from: View) { pendingReturn = from; go('myplan'); }
export function openPlanEdit(go: (v: View) => void) { pendingEdit = true; go('myplan'); }

export function PlanScreen() {
  const { data, go, openWorkout, notify, refresh } = useApp(); const gymLocked = useBilling().locked('gym'), customLocked = useBilling().locked('custom_workout'); const { t, locale } = useLanguage(); const tt = useTrainingLanguage(); const u = tt.ux; const copy = useIntakeLanguage();
  const bu = buildUi[locale === 'my-MM' ? 'my' : 'en'];
  const p = personalUi[locale === 'my-MM' ? 'my' : 'en'], lk = planLock[locale === 'my-MM' ? 'my' : 'en'];
  const [plan, setPlan] = useState<PersonalPlan | null>(null); const [library, setLibrary] = useState<Exercise[]>([]);
  const [location, setLocation] = useState<'home' | 'gym'>('home'); const [busy, setBusy] = useState<number | null>(null);
  const [fromMe] = useState(() => { const v = pendingReturn; pendingReturn = null; return v; });
  const [fromProfile] = useState(() => { const v = pendingEdit; pendingEdit = false; return v; });
  const [screen, setScreenState] = useState<Screen>(fromMe ? { kind: 'schedule' } : fromProfile ? { kind: 'edit' } : { kind: 'plan' }); const [programBusy, setProgramBusy] = useState(false);
  const [swapFor, setSwapFor] = useState<PlanItem | null>(null); const [swapPick, setSwapPick] = useState<string | null>(null); const [swapping, setSwapping] = useState(false);
  const load = (l: 'home' | 'gym') => trainingApi<PersonalPlan>(`plan?location=${l}`).then(setPlan).catch(e => notify(trainingErrorText(e, t, tt)));
  useEffect(() => { const l = getLocation(data.profile?.trainingLocation, data.trainingModes); setLocation(l); void load(l); trainingApi<Exercise[]>('exercises').then(setLibrary).catch(() => {}); }, []);
  // programmes the user built (Build a workout > Save as programme); loaded when My programmes opens, owner-scoped on the server
  const [built, setBuilt] = useState<SavedProgramme[]>([]);
  const loadBuilt = () => trainingApi<SavedProgramme[]>('programmes').then(setBuilt).catch(() => {});
  useEffect(() => { if (screen.kind === 'programs') void loadBuilt(); }, [screen.kind]);
  const openBuild = (preset: SavedProgramme | null = null) => { if (customLocked) { openPlans('custom_workout'); return; } setScreen({ kind: 'build', preset }); };
  const setScreen = (s: Screen) => { setScreenState(s); setSwapFor(null); window.scrollTo({ top: 0 }); };
  const ex = (id: string) => library.find(e => e.id === id);
  const name = (id: string) => { const e = ex(id); return e ? localExercise(e, locale).name.split('—')[0].trim() : ''; };
  const title = (d: PlanDayView) => plan?.program === 'push_pull' && d.split === 'push' ? p.dayPush : plan?.program === 'push_pull' && d.split === 'pull' ? p.dayPull : u.splits[d.split as keyof typeof u.splits] ?? d.split;
  const sets = (n: number) => (n === 1 ? u.plural.set1 : u.plural.sets.replace('{n}', String(n)));
  const dose = (i: PlanItem) => `${sets(i.sets)} × ${i.target} ${i.unit === 'reps' ? u.reps : u.sec}${i.perSide ? ` · ${tt.perSide}` : ''}`;
  const sameDay = (iso: string | null) => !!iso && new Date(iso).toDateString() === new Date().toDateString();
  function switchTo(l: 'home' | 'gym') { if (l === location) return; setLocation(l); try { localStorage.setItem('mingalar-location', l); } catch { /* optional */ } void load(l); }
  async function start(d: PlanDayView) {
    if (data.activeSession) { openWorkout(data.activeSession.id); return; }
    if (!d.items.length) { notify(tt.adaptive.noMatch); return; }
    setBusy(d.day);
    try { const s = await startPlanDay(d, plan!.program, `${u.day} ${d.day} · ${title(d)}`); openWorkout(s.id); }
    catch (e) { notify(trainingErrorText(e, t, tt)); setBusy(null); }
  }
  async function changeProgram(next: ProgramKey) {
    if (programBusy || next === plan?.program) return;
    if (next === 'gym_beginner' && gymLocked) { openPlans('gym'); return; }
    const place = next === 'gym_beginner' ? 'gym' : location;
    setProgramBusy(true);
    try {
      if (place !== location) { setLocation(place); try { localStorage.setItem('mingalar-location', place); } catch { /* optional */ } }
      await trainingApi('program', { program: next });
      await load(place);
    } catch (e) { notify(trainingErrorText(e, t, tt)); }
    finally { setProgramBusy(false); }
  }
  async function swap(item: PlanItem, to: string | null) {
    setSwapping(true);
    try { const next = await trainingApi<PersonalPlan>('plan/swap', { from: item.swappedFrom ?? item.id, to, location, ...(screen.kind === 'day' ? { day: screen.day } : {}) }); setPlan(next); setSwapFor(null); notify(u.swapSaved); }
    catch (e) { notify(trainingErrorText(e, t, tt)); } finally { setSwapping(false); }
  }

  useHideNav(screen.kind !== 'plan');
  if (!plan) return <section className="mf-ps"><div className="sk sk-title"/><div className="sk sk-card"/><div className="sk sk-card"/></section>;

  if (screen.kind === 'edit') return <EditPlan plan={plan} back={() => fromProfile ? go('profile') : setScreen({ kind: 'plan' })} openSchedule={() => setScreen({ kind: 'schedule' })}
    saved={async () => { await refresh(); await load(location); notify(p.saved); if (fromProfile) go('profile'); else setScreen({ kind: 'plan' }); }}/>; // opened from Me > Profile & body: both Back and Save return there (the 'profile' view opens Profile & body by default)
  if (screen.kind === 'schedule') return <Schedule initial={plan.trainingWeekdays ?? []} back={() => (fromMe ? go(fromMe) : setScreen({ kind: 'edit' }))}
    saved={async () => { await refresh(); await load(location); if (fromMe) go(fromMe); else setScreen({ kind: 'edit' }); notify(p.daysSaved); }}/>;
  if (screen.kind === 'build') return <BuildWorkout weekdays={plan.trainingWeekdays ?? []} preset={screen.preset} back={() => setScreen({ kind: 'programs' })} saved={async () => { await loadBuilt(); setScreen({ kind: 'programs' }); }}/>;
  if (screen.kind === 'programs') return <ProgramsScreen built={built} onBuild={() => openBuild()} onUseBuilt={x => openBuild(x)}
    onDeleteBuilt={async x => { try { await trainingApi('programmes/delete', { id: x.id }); await loadBuilt(); notify(bu.removed); } catch (e) { notify(trainingErrorText(e, t, tt)); } }} active={plan.program} gymOn={data.trainingModes?.gym !== false} atHome={location === 'home'} busy={programBusy}
    titles={u.programs} copy={p} backLabel={p.backToPlan} onBack={() => setScreen({ kind: 'plan' })} onViewWeek={() => setScreen({ kind: 'plan' })} onUse={next => void changeProgram(next)}/>;

  const dayView = screen.kind === 'day' ? plan.days.find(x => x.day === screen.day) : undefined;
  if (dayView) {
    const d = dayView;
    const again = d.done && (plan.admin || sameDay(d.doneOn));
    const isFuture = !d.done && plan.current !== null && d.day !== plan.current;
    const canStart = !d.done && !!d.open && !isFuture;
    const alternatives = (item: PlanItem) => { const cur = ex(item.id), g = cur ? groupOf(cur) : null;
      return library.filter(e => e.id !== item.id && !d.items.some(i => i.id === e.id) && g && groupsOf(e).includes(g) && availableAt(e, location))
        .sort((a, b) => Number(groupOf(b) === g) - Number(groupOf(a) === g) || Number(!!b.videoUrl) - Number(!!a.videoUrl)).slice(0, 8); };
    const places = enabledPlaces(data.trainingModes);
    return <section className="mf-ps mf-ps-sub">
      <header className="mf-ps-bar"><button type="button" className="mf-ps-back" aria-label={p.backPlan} onClick={() => setScreen({ kind: 'plan' })}><ChevronLeft size={26}/></button><h1>{u.day} {d.day} · {title(d)}</h1></header>
      <article className="mf-ps-hero">
        <i className="mf-ps-hero-img" style={{ backgroundImage: `url(${coverFor(plan.days, d.day)})` }} aria-hidden="true"/>
        {(canStart || again || data.activeSession)
          ? <button type="button" className="mf-ps-play" aria-label={p.startNow} disabled={busy !== null} onClick={() => { music.prime(); void start(d); }}><Play size={28}/></button>
          : !d.done ? <button type="button" className="mf-ps-play is-locked" disabled aria-disabled="true" aria-label={p.startNow}><Lock size={28}/></button>
          : null}
        <span className="mf-ps-tag">{u.day} {d.day}</span>
        <div className="mf-ps-hero-tx"><h2>{u.day} {d.day} · {title(d)}</h2><p><span><Clock size={16}/>{d.minutes} {u.min}</span><span aria-hidden="true">·</span><span><Dumbbell size={16}/>{d.items.length} {u.exercises}</span></p></div>
      </article>
      <div className="mf-ps-meta"><span>{d.minutes} {u.min}</span><span>{d.items.length} {u.exercises}</span><span>{tt[location]}</span><span>{tt.levels[(data.profile?.experience ?? 'beginner') as keyof typeof tt.levels] ?? data.profile?.experience}</span></div>
      {places.length > 1 && <div className="mf-ps-chips" role="radiogroup" aria-label={`${tt.home} / ${tt.gym}`}>{places.map(l => <button key={l} type="button" role="radio" aria-checked={location === l} className={`mf-ps-chip ${location === l ? 'on' : ''} ${l === 'gym' && gymLocked ? 'locked' : ''}`} onClick={() => guardPlace(gymLocked, switchTo)(l)}>{l === 'home' ? <Home size={18}/> : <Dumbbell size={18}/>}{tt[l]}{l === 'gym' && gymLocked && <Crown size={14} className="mf-place-lock" aria-label="Premium"/>}</button>)}</div>}
      {d.done && <p className="mf-ps-note" role="note">{p.doneNote}</p>}
      {d.split === 'cardio' && <p className="mf-ps-note">{u.cardioNote.replace('{bmi}', plan.bmi ? String(plan.bmi) : '—')}</p>}
      {!d.items.length && <p className="mf-ps-note">{tt.adaptive.noMatch}</p>}
      <ul className="mf-ps-exlist">{d.items.map(i => { const e = ex(i.id);
        return <li key={i.id}><span className="mf-ps-thumb" style={e?.thumbnailUrl ? { backgroundImage: `url(${e.thumbnailUrl})` } : undefined}/>
          <span className="mf-ps-ex-tx"><strong>{name(i.id)}</strong><small>{dose(i)}{i.swappedFrom ? ` · ${u.swapped}` : ''}</small></span>
          {!d.done ? <button type="button" className="mf-ps-swap" onClick={() => { setSwapPick(null); setSwapFor(i); }} aria-label={`${u.swap}: ${name(i.id)}`}>{u.swap}</button> : <Check className="mf-ps-exdone" size={20} aria-label={p.done}/>}</li>; })}</ul>
      <StretchList items={d.stretches} library={library}/>
      {(canStart || again || data.activeSession) && <div className="mf-ps-cta">
        <button type="button" className="mf-ps-go" disabled={busy !== null} onClick={() => { music.prime(); void start(d); }}>
          {busy === d.day ? <Loader2 className="spin" size={20}/> : again && !data.activeSession ? <RotateCcw size={20}/> : <Play size={20}/>}
          <span>{busy === d.day ? u.starting : data.activeSession ? u.resume : again ? p.again : p.startNow}</span></button></div>}
      {!canStart && !d.done && !data.activeSession && <div className="mf-ps-cta mf-ps-cta-locked">
        <button type="button" className="mf-ps-go is-locked" disabled aria-disabled="true"><Lock size={20}/><span>{p.startNow}</span></button>
        {isFuture && plan.current !== null && <p className="mf-ps-muted">{p.finishPrevious.replace('{n}', String(plan.current))}</p>}
      </div>}
      {swapFor && <Modal title={u.swapTitle.replace('{name}', name(swapFor.id))} close={() => setSwapFor(null)} align="center" mark="ring">
        <div className="mf-ps-sheet">
          <p>{p.swapSheetHint.replace('{place}', location === 'gym' ? tt.gym : tt.home)}</p>
          {swapFor.swappedFrom && <button type="button" className={`mf-ps-opt ${swapPick === 'undo' ? 'on' : ''}`} disabled={swapping} onClick={() => setSwapPick('undo')}><span><strong>{u.undoSwap}</strong><small>{name(swapFor.swappedFrom)}</small></span></button>}
          {alternatives(swapFor).length ? alternatives(swapFor).map(e => <button key={e.id} type="button" className={`mf-ps-opt ${swapPick === e.id ? 'on' : ''}`} disabled={swapping} onClick={() => setSwapPick(e.id)}>
            <span><strong>{name(e.id)}</strong><small>{[...(e.primaryMuscles ?? []).map(m => tt.muscleNames[m as keyof typeof tt.muscleNames] ?? m), ...e.equipment.slice(0, 1).map(q => t.equipmentLabels[q as keyof typeof t.equipmentLabels] ?? q)].join(' · ')}</small></span></button>)
            : <p className="mf-ps-muted">{u.swapNone}</p>}
          <button type="button" className="mf-ps-go" disabled={swapping} onClick={() => { if (swapPick === 'undo') void swap(swapFor, null); else if (swapPick) void swap(swapFor, swapPick); else setSwapFor(null); }}>{swapping && <Loader2 className="spin" size={18}/>}<span>{p.swapDone}</span></button>
        </div></Modal>}
    </section>;
  }

  const blockWeek = ((plan.week - 1) % 4) + 1;
  const current = plan.days.find(x => x.day === plan.current && !x.done) ?? null;
  const doneToday = plan.days.find(x => x.done && sameDay(x.doneOn));
  return <section className="mf-ps">
    <header className="mf-ps-head"><h1>{p.title}</h1><button type="button" className="mf-ps-edit" onClick={() => setScreen({ kind: 'edit' })}><Pencil size={16}/>{p.edit}</button></header>
    <div className="mf-ps-namerow"><h2 className="mf-ps-name">{plan.program === 'personal' ? p.planName.replace('{goal}', data.profile?.weightGoal === 'lose' ? tt.quiz.goals.lose : t[data.profile?.goal ?? 'general_fitness']) : u.programs[plan.program].title}</h2><button type="button" className="mf-ps-change" onClick={() => setScreen({ kind: 'programs' })}>{p.change}</button></div>
    <div className="mf-ps-stage"><span className="mf-ps-bee"><Mascot state={plan.completed === plan.total && plan.total ? 'celebrating' : 'idle'} size={56} label=""/></span>
      <span><small>{p.weekOnly.replace('{w}', String(blockWeek)).replace('{m}', '4')}</small>
        <strong>{u.stages[plan.stage]}{plan.deload ? ` · ${u.deloadWeek}` : ''}</strong></span>
      <b className="mf-ps-count" role="progressbar" aria-valuemin={0} aria-valuemax={plan.total} aria-valuenow={plan.completed} aria-label={p.weekOf.replace('{w}', String(blockWeek)).replace('{m}', '4').replace('{d}', String(plan.completed)).replace('{t}', String(plan.total))}><LayoutGrid size={20} aria-hidden="true"/>{plan.completed}/{plan.total}</b></div>
    {(plan.missed ?? 0) > 0 && <p className="mf-ps-bnote" role="note">{lk.missed.replace('{n}', String(plan.missed)).replace('{d}', String(plan.current))}</p>}
    {!plan.days.length && <p className="mf-ps-muted">{p.noDays}</p>}
    {plan.days.length > 0 && !current && <p className="mf-ps-bnote" role="note">{u.weekDone}</p>}
    <ol className="mf-ps-tl">{plan.days.map(d => { const isToday = current?.day === d.day, locked = isToday && plan.lockedToday && !data.activeSession;
      return <li key={d.day} className={`${isToday ? 'is-today' : ''} ${d.done ? 'is-done' : ''}`}>
        <span className="mf-ps-dot" aria-hidden="true">{d.done && <Check size={14} strokeWidth={3}/>}</span>
        {/* owner design "Your plan" (2026-12-04): today is a photo card with Start now; other days are compact cards with
            the photo on the right and a Done / Upcoming tag */}
        {isToday ? <article className="mf-ps-day mf-ps-now">
          <button type="button" className="mf-ps-day-main" onClick={() => setScreen({ kind: 'day', day: d.day })}>
            <i className="mf-ps-now-img" style={{ backgroundImage: `url(${coverFor(plan.days, d.day)})` }} aria-hidden="true"/>
            <span className="mf-ps-badge">{locked ? p.lockedTag : p.todayTag}</span>
            <span className="mf-ps-now-tx"><strong>{u.day} {d.day}</strong><small>{title(d)}</small></span>
            <span className="mf-ps-now-chips"><span><Clock size={14} aria-hidden="true"/>{d.minutes} {u.min}</span><span><Dumbbell size={14} aria-hidden="true"/>{d.items.length} {u.exercises}</span></span>
          </button>
          {locked
            ? <div className="mf-ps-day-act"><button type="button" className="mf-ps-go is-locked" disabled aria-disabled="true"><Lock size={20}/><span>{p.startNow}</span></button></div>
            : <div className="mf-ps-day-act"><MusicPicker iconOnly/><button type="button" className="mf-ps-go" disabled={busy !== null} onClick={() => { music.prime(); void start(d); }}>
              {busy === d.day ? <Loader2 className="spin" size={20}/> : <Play size={20}/>}<span>{busy === d.day ? u.starting : data.activeSession ? u.resume : p.startNow}</span></button></div>}
        </article>
        : <article className="mf-ps-day mf-ps-next">
          <button type="button" className="mf-ps-day-main" onClick={() => setScreen({ kind: 'day', day: d.day })}>
            <span className="mf-ps-next-tx"><span className={`mf-ps-badge ${d.done ? 'done' : ''}`}>{d.done ? p.doneTag : p.upcoming}</span>
              <strong>{u.day} {d.day}</strong><small>{title(d)}</small><small className="mf-ps-next-m">{d.minutes} {u.min}<i aria-hidden="true"/>{d.items.length} {u.exercises}</small></span>
            <i className="mf-ps-next-img" style={{ backgroundImage: `url(${coverFor(plan.days, d.day)})` }} aria-hidden="true"/>
          </button>
        </article>}</li>; })}</ol>
    {/* Real plan explanations (AI rationale, time budget). The reference demo shows none under the week card, so they sit below the timeline. */}
    {(plan.source === 'ai' && plan.aiRationale) || plan.days.some(d => d.minutes < plan.sessionMinutes - 3) ? <div className="mf-ps-foot">
      {plan.source === 'ai' && plan.aiRationale && <p className="mf-ps-bnote" role="note">{(locale === 'my-MM' && plan.aiRationaleMy) || plan.aiRationale}</p>}
      {plan.days.some(d => d.minutes < plan.sessionMinutes - 3) && <p className="mf-ps-muted">{copy.budgetHint}</p>}
    </div> : null}
    {current && plan.lockedToday && !data.activeSession && <div className="mf-ps-locked" role="status"><p className="mf-ps-bnote">{lk.locked.replace('{n}', String(current.day))}</p>
      <div className="mf-ps-locked-row">{doneToday && <button type="button" className="mf-ps-pill" disabled={busy !== null} onClick={() => void start(doneToday)}>{busy === doneToday.day ? <Loader2 className="spin" size={18}/> : <RotateCcw size={18}/>}{lk.again} · {u.day} {doneToday.day}</button>}
        <button type="button" className="mf-ps-pill" onClick={() => go('discover')}><Compass size={18}/>{lk.free}</button></div></div>}
  </section>;
}

// Edit plan: goal, level, focus areas (optional, up to 3) and workout length. Saved through the owner-scoped prefs API;
// the plan is rebuilt on the next read, so changes apply from today and finished days stay done.
function EditPlan({ plan, back, openSchedule, saved }: { plan: PersonalPlan; back: () => void; openSchedule: () => void; saved: () => Promise<void> }) {
  const { data } = useApp(); const { t, locale } = useLanguage(); const tt = useTrainingLanguage(); const p = personalUi[locale === 'my-MM' ? 'my' : 'en'];
  const prof = data.profile;
  const initialGoal: GoalChoice = prof?.weightGoal === 'lose' ? 'lose' : (prof?.goal ?? 'general_fitness');
  const [goal, setGoal] = useState<GoalChoice>(initialGoal); const [level, setLevel] = useState<Level>((prof?.experience as Level) ?? 'beginner');
  const [body, setBody] = useState<BodyPreferences>(() => readBodyPreferences(plan.bodyPreferences ?? DEFAULT_BODY_PREFERENCES));
  const [minutes, setMinutes] = useState<number>(plan.sessionMinutes || prof?.sessionMinutes || 20); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const days = [...(plan.trainingWeekdays ?? [])].sort((a, b) => a - b);
  async function save() {
    setBusy(true); setError('');
    const goalFields = goal === initialGoal ? {} : { goal: goal === 'lose' ? 'general_fitness' : goal, weightGoal: goal === 'lose' ? 'lose' : goal === 'build_muscle' ? 'gain' : 'maintain' };
    try { await trainingApi('prefs', { ...goalFields, experience: level, sessionMinutes: minutes, bodyPreferences: body }); await saved(); }
    catch (e) { setError(errorText(e, t)); } finally { setBusy(false); }
  }
  const focusOn = (a: typeof FOCUS_AREAS[number]) => body.focusAreas.includes(a);
  return <section className="mf-ps mf-ps-sub mf-ps-editscreen">
    <header className="mf-ps-bar"><button type="button" className="mf-ps-back" aria-label={tt.ux.back} onClick={back}><ChevronLeft size={26}/></button><h1>{p.editTitle}</h1></header>
    <p className="mf-ps-intro">{p.editIntro}</p>
    <label className="mf-ps-field"><span>{p.goal}</span><span className="mf-ps-select"><select value={goal} onChange={e => setGoal(e.target.value as GoalChoice)}>
      <option value="lose">{tt.quiz.goals.lose}</option>{(['general_fitness', 'build_strength', 'build_muscle', 'improve_endurance'] as const).map(g => <option key={g} value={g}>{t[g]}</option>)}</select><ChevronDown size={20} aria-hidden="true"/></span></label>
    <label className="mf-ps-field"><span>{p.level}</span><span className="mf-ps-select"><select value={level} onChange={e => setLevel(e.target.value as Level)}>
      {(['beginner', 'intermediate', 'advanced'] as const).map(l => <option key={l} value={l}>{t[l]}</option>)}</select><ChevronDown size={20} aria-hidden="true"/></span></label>
    <fieldset className="mf-ps-group"><legend>{p.focus}</legend><p className="mf-ps-muted">{p.focusHint}</p>
      <div className="mf-ps-chips wrap mf-ps-focus">{FOCUS_AREAS.map(a => <button key={a} type="button" aria-pressed={focusOn(a)} className={`mf-ps-chip ${focusOn(a) ? 'on' : ''}`} onClick={() => setBody(b => ({ ...b, focusAreas: toggleFocus(b.focusAreas, a) }))}>{tt.quiz.details.focus[a]}</button>)}</div></fieldset>
    <fieldset className="mf-ps-group"><legend>{p.duration}</legend>
      <div className="mf-ps-seg" role="radiogroup" aria-label={p.duration}>{MINUTES.map(m => <button key={m} type="button" role="radio" aria-checked={minutes === m} className={minutes === m ? 'on' : ''} onClick={() => setMinutes(m)}>{m} {tt.ux.min}</button>)}</div>
      <p className="mf-ps-muted">{p.durationHint}</p></fieldset>
    <button type="button" className="mf-ps-daycard" onClick={openSchedule}><span className="mf-ps-ico" aria-hidden="true"><CalendarCheck size={20}/></span>
      <strong>{p.changeDays}</strong><small>{p.daysSummary.replace('{days}', days.map(i => t.weekdaysShort[i]).join(', ') || '—').replace('{n}', String(days.length))}</small><ChevronRight className="mf-ps-chev" size={20} aria-hidden="true"/></button>
    {error && <p className="error-text" role="alert">{error}</p>}
    <div className="mf-ps-cta"><button type="button" className="mf-ps-go" disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="spin" size={20}/>}<span>{p.saveChanges}</span></button></div>
  </section>;
}

// Training schedule: the weekday picker (0 = Mon) saved through the game schedule API (also sets days per week).
function Schedule({ initial, back, saved }: { initial: number[]; back: () => void; saved: () => Promise<void> }) {
  const { t, locale } = useLanguage(); const tt = useTrainingLanguage(); const p = personalUi[locale === 'my-MM' ? 'my' : 'en'];
  const [days, setDays] = useState<number[]>(() => [...initial].sort((a, b) => a - b)); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const toggle = (i: number) => setDays(d => d.includes(i) ? d.filter(x => x !== i) : [...d, i].sort((a, b) => a - b)); // all 7 can be picked: the rule below explains why Save stays off
  async function save() {
    setBusy(true); setError('');
    try { await gameApi('schedule', { weekdays: days }); await saved(); } catch (e) { setError(errorText(e, t)); } finally { setBusy(false); }
  }
  const valid = days.length >= 1 && days.length <= 6;
  return <section className="mf-ps mf-ps-sub">
    <header className="mf-ps-bar"><button type="button" className="mf-ps-back" aria-label={tt.ux.back} onClick={back}><ChevronLeft size={26}/></button><h1>{p.scheduleTitle}</h1></header>
    <p className="mf-ps-intro">{p.scheduleIntro}</p>
    <fieldset className="mf-ps-group"><legend>{p.trainingDays}</legend>
      <div className="mf-ps-chips wrap">{t.weekdaysShort.map((w, i) => <button key={w} type="button" aria-pressed={days.includes(i)} className={`mf-ps-chip ${days.includes(i) ? 'on' : ''}`} onClick={() => toggle(i)}>{w}</button>)}</div>
      {valid ? <p className="mf-ps-muted">{p.daysRule}</p> : <p className="error-text" role="alert">{days.length === 0 ? p.pickOneDay : p.keepRestDay}</p>}</fieldset>
    <div className="mf-ps-stats"><div><strong>{days.length}</strong><small>{p.perWeek}</small></div><div><strong>{7 - days.length}</strong><small>{p.restDays}</small></div></div>
    <label className="mf-ps-field"><span>{p.timezone}</span><span className="mf-ps-select is-disabled"><select value="Asia/Yangon" disabled><option value="Asia/Yangon">Asia/Yangon</option></select><ChevronDown size={20} aria-hidden="true"/></span></label>
    <p className="mf-ps-muted">{p.timezoneNote}</p>
    {error && <p className="error-text" role="alert">{error}</p>}
    <div className="mf-ps-cta"><button type="button" className="mf-ps-go" disabled={busy || !valid} onClick={() => void save()}>{busy && <Loader2 className="spin" size={20}/>}<span>{p.save}</span></button></div>
  </section>;
}
