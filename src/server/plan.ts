import { requireTrainingPlace, resolveTrainingPlace } from './training-modes';
import { activeCatalog } from './catalog';
import { hasPaidPackage, planAccess, stretchAccess } from './billing';
import { eligibleExercises } from '@/shared/workout-policy';
import { z } from 'zod';
import { availableAt, hasCollectionVideo } from '@/shared/exercise-place';
import { startingStep, sessionBudget } from '@/shared/training-profile';
import { coverGroups, fillToMinutes, itemsFromBlocks, minutesFor, trimToMinutes, type DaySplit, type PlanItem } from '@/shared/plan';
import { readAiPlan } from './ai-plan-store';
import { pickSession, type Split } from '@/shared/program';
import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';
import { civilDay } from './streak';
import { isAdminUser } from './admin-auth';
import { buildWeek, bmiBand, bmiOf, muscleBalance, placeOf, programSplits, stageOf, startStep, PROGRAMS, type ProgramKey } from '@/shared/plan';
import { doneBalance } from './balance';
import { adaptiveWeek } from './adaptation';
import { progressionFor } from './progression';
import { readinessScore } from './pt';
import { addDay, weekday } from './streak';
import { energySummary } from './energy';
import { workoutKcal } from '@/shared/energy';
import type { Level } from '@/shared/dose';
import { bodyPreferencesSchema, focusMuscles, readBodyPreferences } from '@/shared/body-preferences';
import { dayStretches, isStretch, stretchPool, stretchSeconds, trainedMuscles } from '@/shared/stretch';
import { mirrorsSides } from '@/shared/sides';

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
async function library() {
  return (await prisma.exercise.findMany({ where: activeCatalog })).map(e => ({ id: e.id, name: e.name, primaryMuscles: strings(e.primaryMuscles), secondaryMuscles: strings(e.secondaryMuscles), equipment: strings(e.equipment),
    difficulty: e.difficulty, tags: strings(e.tags), tracking: e.tracking, guidance: (e.guidance ?? {}) as { home?: unknown[]; perSide?: boolean }, thumbnailUrl: e.thumbnailUrl, videoUrl: e.videoUrl, cmsManaged: e.cmsManaged }));
}

// The user's programme, one week at a time: when every day of the week is done, its completion % and feedback
// decide next week's step (up / same / down). Location comes from the client (home/gym switch).
async function getPlanWeek(userId: string, rawLocation: unknown) {
  const requestedLocation = rawLocation === 'gym' ? 'gym' : rawLocation === 'home' ? 'home' : null;
  const [profile, weight, lib, game] = await Promise.all([
    prisma.fitnessProfile.findUnique({ where: { userId } }),
    prisma.bodyMeasurement.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' }, select: { weightKg: true } }), library(),
    prisma.gameState.findUnique({ where: { userId }, select: { weekdays: true } })]);
  if (!profile?.onboarded || profile.intakeVersion !== 1) throw new ApiError(400, 'COMPLETE_PROFILE_FIRST');
  const location = await resolveTrainingPlace(requestedLocation ?? (profile.trainingLocation === 'gym' ? 'gym' : 'home'), userId);
  const health = profile.screening as Record<string,boolean>;
  // health answers do not block the plan (owner decision); low-impact selection + a coach safety note apply instead
  const program = location === 'home' && profile.program === 'gym_beginner' ? 'personal' : (PROGRAMS as readonly string[]).includes(profile.program) ? profile.program as ProgramKey : 'personal';
  const screened = Object.values((profile.screening ?? {}) as Record<string, boolean>).some(Boolean);
  const level: Level = screened ? 'beginner' : profile.experience as Level;
  let week = profile.planWeek;
  const age = profile.birthYear ? new Date().getUTCFullYear() - profile.birthYear : null;
  const factors = { goal: profile.goal, weightGoal: profile.weightGoal, age, activityLevel: profile.activityLevel, screened, fatigue:false };
  const initialStep = profile.planStep < 0 ? startingStep(level, factors) : profile.planStep;
  const adaptive = await adaptiveWeek(userId, { program, week, step: initialStep, planned: programSplits(program, profile.daysPerWeek, location).length, screened });
  const n = adaptive.base.planned, step = adaptive.decision.step;
  if (profile.planStep !== step) await prisma.fitnessProfile.update({ where: { userId }, data: { planStep: step } });
  const sessions = await prisma.workoutSession.findMany({ where: { userId, status: 'completed', programKey: program, programDay: { not: null } }, select: { id: true, programDay: true, completionPct: true, endedAt: true }, orderBy: { endedAt: 'asc' } });
  const byDay = new Map<number, { pct: number | null; id: string; endedAt: Date | null }>();
  for (const x of sessions) byDay.set(x.programDay!, { pct: x.completionPct, id: x.id, endedAt: x.endedAt });
  const latest = adaptive.latestSession;
  const reason = adaptive.decision.reasons.includes('pain') ? 'pain' : adaptive.decision.change === 'down' ? 'too_hard' : adaptive.decision.change === 'up' ? 'too_easy' : 'on_track';
  const lastAdapt = latest ? { sessionId: latest.id, pct: latest.completionPct, difficulty: latest.feedback?.difficulty ?? null, ...adaptive.decision, reason } : null;
  let lastChange: { week: number; avg: number; change: 'up' | 'same' | 'down' } | null = null;
  const previous = await prisma.aiMemory.findUnique({ where: { userId_key: { userId, key: 'plan:last' } } });
  if (previous) try { lastChange = JSON.parse(previous.content); } catch { /* no historic review */ }
  const bmi = bmiOf(weight?.weightKg, profile.heightCm);
  const limits = (profile.limitations ?? '').toLowerCase();
  const check = await prisma.readinessCheck.findUnique({ where: { userId_day: { userId, day: civilDay(new Date(), profile.timezone) } } });
  const readiness = check ? readinessScore(check) : null, tired = readiness !== null && readiness <= 2.4;
  factors.fatigue=tired;
  const bodyPreferences = readBodyPreferences(profile.bodyPreferences);
  const owned = strings(profile.equipment);
  // The home programme must never require equipment the account did not select.
  const protectedTags: Record<string, string[]> = { knees: ['knee-loaded', 'jumping'], back: ['back-loaded'], shoulders: ['overhead'], wrists: ['wrist-loaded'] };
  const avoided = new Set(bodyPreferences.protectedAreas.flatMap(a => protectedTags[a] ?? []));
  const access = await planAccess(userId), allowed = access.allowed; // Premium moves need the package's full exercise library
  const eligible = eligibleExercises(lib,profile,location).filter(allowed);
  const recentSets=await prisma.workoutSet.findMany({where:{session:{userId,status:'completed',endedAt:{gte:new Date(Date.now()-7*86400000)}},completed:true},select:{exerciseId:true},orderBy:{loggedAt:'desc'},take:400});
  const days = buildWeek({ program, daysPerWeek: n, library: eligible, location, step: adaptive.todayChoice?.lighter ? Math.max(0, step - 1) : step, bmi, week, sessionMinutes: adaptive.todayChoice?.minutes ?? profile.sessionMinutes, lowImpact: screened || (age ?? 0) >= 65 || /knee|ဒူး/.test(limits), priorityMuscles: focusMuscles(bodyPreferences), factors, recentExerciseIds:recentSets.map(s=>s.exerciseId) });
  const byId = new Map(eligible.map(e => [e.id, e]));
  // user swaps ("replace X with Y") per programme + place; skipped when the target is missing, wrong place or already in that day
  const swaps = await readSwaps(userId, program, location);
  // a swap is saved for one plan day ("d2:<id>"); an older global one ("<id>") still applies to every day without its own
  const applySwaps = () => { for (const d of days) d.items = d.items.map(i => { const to = swaps[daySwapKey(d.day, i.id)] ?? swaps[i.id], e = to ? byId.get(to) : null;
    return e && availableAt(e, location) && !d.items.some(x => x.id === to) ? { ...i, id: e.id, swappedFrom: i.id } : i; }); };
  applySwaps();
  // Gym day still under 75% of the chosen length: add sets (capped at 5 per lift), then eligible library moves of the
  // same focus (compound first, same safety filters) at 3 x 10 with a 90 s rest, one at a time.
  const topUpGym = (items: PlanItem[], split: string, chosen: number) => {
    let next = minutesFor(items) < chosen * 0.75 ? fillToMinutes(items, chosen, step) : items;
    const focus = (['push', 'pull', 'legs', 'core', 'full', 'upper', 'lower'] as const).find(f => f === split) as Split | undefined;
    if (focus) for (const x of pickSession(focus, eligible, 'gym', level, 10)) {
      if (minutesFor(next) >= chosen * 0.75) break; if (next.some(i => i.id === x.exercise.id) || x.dose.unit !== 'reps') continue;
      next = fillToMinutes([...next, { id: x.exercise.id, sets: 3, target: 10, unit: 'reps', rest: 90, perSide: false }], chosen, step); }
    return next;
  };
  // LLM-designed week (src/server/ai-plan.ts) replaces the rule-based items when it exists for this week + place.
  const ai = await readAiPlan(userId, program, location, week);
  if (ai) days.forEach((d, i) => { const a = ai.days[i]; if (!a) return;
    const items = itemsFromBlocks(a.blocks).filter(item => byId.has(item.id)), chosen = adaptive.todayChoice?.minutes ?? profile.sessionMinutes;
    // safety net: the player sets rests by fatigue (10-45 s), so an LLM day planned with long rests can play far
    // shorter than the chosen length; add rounds (round-robin, capped) until it is close to that length, and when the
    // rounds are maxed add this day's own rule-plan moves (same place, same safety filters) one at a time
    if (items.length) {
      let next = minutesFor(items) < chosen * 0.75 ? fillToMinutes(items, chosen, step) : items;
      for (const extra of d.items) { if (minutesFor(next) >= chosen * 0.75) break; if (next.some(x => x.id === extra.id)) continue;
        next = fillToMinutes([...next, { ...extra, sets: Math.min(extra.sets, 3) }], chosen, step); }
      // owner rule 2026-12-04: the AI day also trains every group its focus names (checkPlan asks the LLM first; this is the net)
      const coverSplit = ({ full: 'full', upper: 'upper', push: 'push', pull: 'pull', legs: 'legs', lower: 'legs', core: 'core' } as Record<string, DaySplit>)[a.focus];
      if (coverSplit) next = coverGroups(next, { split: coverSplit, pool: d.items, library: eligible, location, level, lowImpact: screened || (age ?? 0) >= 65 || /knee|ဒူး/.test(limits), max: next.length, reorder: false });
      if (location === 'gym') next = topUpGym(next, a.focus, chosen);
      d.items = next; d.minutes = minutesFor(d.items); if (['full', 'upper', 'lower', 'legs', 'core', 'cardio', 'push', 'pull'].includes(a.focus)) d.split = a.focus as typeof d.split; } });
  // the user's swaps also apply to an LLM-designed week (it replaced the rule items above), so a swap is never lost
  if (ai) applySwaps();
  if (location === 'gym') {
    const suggestions = await progressionFor(userId, [...new Set(days.flatMap(d => d.items.map(i => i.id)))]);
    for (const day of days) for (const item of day.items) {
      const suggestion = suggestions[item.id]?.suggestion;
      if (item.unit === 'reps' && suggestion) {
        const blocked = adaptive.decision.change !== 'same' || adaptive.decision.reasons.some(r => r !== 'steady' && r !== 'progress');
        item.weightKg = blocked && suggestion.note === 'ADD_LOAD' ? Math.max(...suggestion.previous.map(s => s.weightKg), 0) : suggestion.weightKg;
        item.target = adaptive.decision.change === 'down' ? Math.min(item.target, suggestion.reps) : suggestion.reps;
        item.loadNote = blocked && suggestion.note === 'ADD_LOAD' ? 'HOLD' : suggestion.note;
      }
    }
  }
  // Progression can change reps after generation; keep the time label and selected ceiling truthful.
  if (location === 'gym') for (const day of days) {
    const budget=sessionBudget(adaptive.todayChoice?.minutes??profile.sessionMinutes, adaptive.todayChoice?.lighter?Math.max(0,step-1):step, factors);
    day.items=trimToMinutes(day.items,budget);
    // progression can also LOWER reps (e.g. an AI 10-rep day becomes 6 reps), making the day far shorter than chosen:
    // add sets again (capped at 5 per lift) so the day stays close to the chosen length
    if(minutesFor(day.items)<budget*0.75)day.items=topUpGym(day.items,day.split,budget);
    day.minutes=minutesFor(day.items);
  }
  // Package plan level (CMS): a basic plan keeps the first N moves of each open day (warm-up and main moves first)
  const planMoves = access.planMoves;
  if (planMoves > 0) for (const day of days) if (!byDay.has(day.day) && day.items.length > planMoves) { day.items = day.items.slice(0, planMoves); day.minutes = minutesFor(day.items); }
  // every day ends with stretches for the muscles it trained (CMS "Giãn cơ" videos; protected areas respected); they
  // play after the main moves and are not counted in the package move limit or the day's minutes
  const stretchOk = await stretchAccess(userId), stretches = stretchPool(lib.filter(allowed).filter(stretchOk), avoided), libById = new Map(lib.map(e => [e.id, e]));
  const paid = await hasPaidPackage(userId);
  days.forEach((day, i) => { day.stretches = dayStretches(ai?.days[i]?.stretches, trainedMuscles(day.items, libById), stretches, stretchSeconds(day.minutes, paid), day.items.map(x => x.id)); });
  // Finished days stay as they were played: the plan is rebuilt on every read (new step, recent moves), so a done day shows
  // the moves of the session that completed it, not a fresh rule-plan pick.
  const played = await playedDayItems([...byDay.values()].map(x => x.id), libById);
  days.forEach(day => { const x = played.get(byDay.get(day.day)?.id ?? ''); if (!x?.items.length) return;
    day.items = x.items; day.minutes = minutesFor(x.items); day.stretches = x.stretches; });
  const current = days.find(d => !byDay.has(d.day))?.day ?? null;
  // Plan days open by calendar: day k opens (k - first) days after the first plan day was done. A missed day stays open,
  // so after skipping, both the missed day and today's day are available (catch-up). Free workouts are never locked.
  const todayCivil = civilDay(new Date(), profile.timezone);
  const admin = await isAdminUser(userId); // admins: nothing locked
  const first = sessions.find(x => x.endedAt);
  const anchor = first ? { day: first.programDay!, date: civilDay(first.endedAt!, profile.timezone) } : null;
  const opensOn = (day: number) => anchor ? addDay(anchor.date, Math.max(0, day - anchor.day)) : (day === current ? todayCivil : null);
  const isOpen = (day: number) => !byDay.has(day) && (admin || (() => { const o = opensOn(day); return !!o && o <= todayCivil; })());
  const lockedToday = current !== null && !isOpen(current);
  const missed = admin ? 0 : Math.max(0, days.filter(d => isOpen(d.day)).length - 1);
  const balance = { plan: muscleBalance(days.flatMap(d => d.items.map(i => ({ id: i.id, sets: i.sets }))), lib).issues, done: (await doneBalance(userId)).issues };
  const kg = weight?.weightKg ?? 65;
  const pastWeeks = Array.from({ length: week - 1 }, (_, i) => i + 1).map(w => {
    const ds = Array.from({ length: n }, (_, i) => (w - 1) * n + i + 1).map(d => byDay.get(d)).filter(Boolean) as { pct: number | null }[];
    return { week: w, done: ds.length, avg: ds.length ? Math.round(ds.reduce((a, x) => a + (x.pct ?? 0), 0) / ds.length) : 0 };
  });
  return {
    program, location, level, bmi, band: bmiBand(bmi), heightCm: profile.heightCm, weightKg: weight?.weightKg ?? null, daysPerWeek: n,
    week, step, stage: stageOf(step), deload: week % 4 === 0 && step > 0, lastChange, pastWeeks, sessionMinutes: profile.sessionMinutes,
    nickname: profile.nickname, bodyPreferences, adaptive: { decision: adaptive.decision, data: adaptive.data, review: adaptive.review, todayChoice: adaptive.todayChoice }, balance, lastAdapt, readiness, tired, current, completed: days.filter(d => byDay.has(d.day)).length, total: days.length,
    planMoves: planMoves || null, trainingWeekdays: (game?.weekdays as number[] | undefined) ?? [], lockedToday, admin, missed, source: ai ? 'ai' as const : 'rules' as const, aiRationale: ai?.rationale ?? null, aiRationaleMy: ai?.rationaleMy ?? null,
    days: days.map(d => ({ ...d, open: isOpen(d.day), opensOn: opensOn(d.day), kcal: workoutKcal(d.minutes, kg), done: byDay.has(d.day), pct: byDay.get(d.day)?.pct ?? null, doneOn: byDay.get(d.day)?.endedAt ?? null,
      thumb: d.items.map(i => byId.get(i.id)?.thumbnailUrl).find(Boolean) ?? null })),
  };
}

export async function getPlan(userId: string, rawLocation: unknown) {
  const plan = await getPlanWeek(userId, rawLocation);
  if (plan.admin && plan.current === null && plan.total > 0 && plan.week < 520) {
    // Admin fast testing: use actual completed sessions, never invent a health/weekly review.
    await prisma.$transaction(async tx => {
      const changed = await tx.fitnessProfile.updateMany({ where: { userId, program: plan.program, planWeek: plan.week }, data: { planWeek: plan.week + 1, planStep: plan.adaptive.decision.step } });
      if (changed.count) {
        const content = JSON.stringify({ week: plan.week, avg: plan.adaptive.decision.avg ?? 0, change: plan.adaptive.decision.change, adminFastTest: true });
        await tx.aiMemory.upsert({ where: { userId_key: { userId, key: 'plan:last' } }, create: { userId, key: 'plan:last', content }, update: { content } });
      }
    });
    return getPlanWeek(userId, rawLocation);
  }
  return plan;
}

/** The moves a finished plan session was played with (main moves and closing stretches), as plan items. */
async function playedDayItems(sessionIds: string[], libById: Map<string, { id: string; tags: string[] }>) {
  const out = new Map<string, { items: PlanItem[]; stretches: PlanItem[] }>();
  if (!sessionIds.length) return out;
  const rows = await prisma.sessionExercise.findMany({ where: { sessionId: { in: sessionIds }, skipped: false }, orderBy: [{ sessionId: 'asc' }, { order: 'asc' }] });
  for (const r of rows) {
    const entry = out.get(r.sessionId) ?? { items: [], stretches: [] }; out.set(r.sessionId, entry);
    const perSide = r.timed && mirrorsSides(r.exerciseId);
    const item: PlanItem = { id: r.exerciseId, sets: perSide ? Math.max(1, Math.round(r.sets / 2)) : r.sets, target: r.reps, unit: r.timed ? 'seconds' : 'reps', rest: r.restSeconds, perSide, ...(r.targetKg > 0 ? { weightKg: r.targetKg } : {}) };
    (isStretch({ tags: libById.get(r.exerciseId)?.tags }) ? entry.stretches : entry.items).push(item);
  }
  return out;
}
const swapKey = (program: string, location: string) => `plan:swaps:${program}:${location}`;
export const daySwapKey = (day: number, id: string) => `d${day}:${id}`;
async function readSwaps(userId: string, program: string, location: string): Promise<Record<string, string>> {
  const m = await prisma.aiMemory.findUnique({ where: { userId_key: { userId, key: swapKey(program, location) } } });
  try { const v = m ? JSON.parse(m.content) : {}; return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
/** Replace one exercise of the user's programme with another (or undo with to=null). Owner-scoped; validated against the library. */
export async function swapExercise(userId: string, raw: unknown) {
  const b = z.object({ from: z.string().min(1).max(80), to: z.string().min(1).max(80).nullable(), location: z.enum(['home', 'gym']), day: z.number().int().min(1).max(600).optional() }).strict().parse(raw);
  const profile = await prisma.fitnessProfile.findUnique({ where: { userId }, select: { program: true, onboarded: true } });
  if (!profile?.onboarded) throw new ApiError(400, 'COMPLETE_PROFILE_FIRST');
  if (b.to) {
    const e = await prisma.exercise.findUnique({ where: { id: b.to }, select: { id: true, equipment: true, videoUrl: true } });
    if (!e) throw new ApiError(404, 'NOT_FOUND');
    if (!availableAt({ id: e.id, equipment: strings(e.equipment) }, b.location) || !hasCollectionVideo({id:e.id,equipment:strings(e.equipment),videoUrl:e.videoUrl})) throw new ApiError(400, 'SWAP_NOT_ALLOWED');
  }
  await requireTrainingPlace(b.location, userId);
  const swaps = await readSwaps(userId, profile.program, b.location);
  const slot = b.day ? daySwapKey(b.day, b.from) : b.from;
  if (b.to && b.to !== b.from) swaps[slot] = b.to; else delete swaps[slot];
  if (Object.keys(swaps).length > 40) throw new ApiError(400, 'TOO_MANY_SWAPS');
  const key = swapKey(profile.program, b.location), content = JSON.stringify(swaps);
  await prisma.aiMemory.upsert({ where: { userId_key: { userId, key } }, create: { userId, key, content }, update: { content } });
  return getPlan(userId, b.location);
}

// Daily score for the last 7 days: workout 50% + water 25% + food 25%. A planned rest day counts the workout part as done.
export async function dayScores(userId: string, now = new Date()) {
  const [profile, game, weight, user] = await Promise.all([
    prisma.fitnessProfile.findUnique({ where: { userId } }), prisma.gameState.findUnique({ where: { userId }, select: { weekdays: true } }),
    prisma.bodyMeasurement.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' }, select: { weightKg: true } }), prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } })]);
  const zone = profile?.timezone ?? 'Asia/Yangon', today = civilDay(now, zone), days = Array.from({ length: 7 }, (_, i) => addDay(today, i - 6));
  const since = new Date(now.getTime() - 8 * 86400000);
  const [sessions, water, food] = await Promise.all([
    prisma.workoutSession.findMany({ where: { userId, status: 'completed', endedAt: { gte: since } }, select: { endedAt: true, completionPct: true } }),
    prisma.waterLog.findMany({ where: { userId, day: { in: days } }, select: { day: true, ml: true } }),
    prisma.foodLog.findMany({ where: { userId, day: { in: days } }, select: { day: true, kcal: true } })]);
  let kcalTarget = 2000; try { kcalTarget = (await energySummary(userId)).targetIntake ?? 2000; } catch { /* profile incomplete */ }
  const planned = (game?.weekdays as number[] | undefined) ?? [];
  const joined = user ? civilDay(user.createdAt, zone) : today;
  const rows = days.map(day => {
    if (day < joined) return { day, score: null, workout: null, water: null, food: null, rest: false };
    const ses = sessions.filter(x => x.endedAt && civilDay(x.endedAt, zone) === day);
    const rest = !planned.includes(weekday(day));
    const workout = ses.length ? Math.max(...ses.map(x => x.completionPct ?? 100)) : rest ? 100 : 0;
    const ml = water.filter(w => w.day === day).reduce((a, w) => a + w.ml, 0);
    const waterPct = Math.min(100, Math.round(ml / effectiveWaterMl(profile?.waterGoalMl, weight?.weightKg ?? null, ses.length > 0) * 100));
    const kcal = food.filter(f => f.day === day).reduce((a, f) => a + f.kcal, 0);
    const foodPct = kcal === 0 ? 0 : kcal <= kcalTarget * 1.1 ? Math.min(100, Math.round(kcal / kcalTarget * 100)) : Math.max(0, Math.round(100 - (kcal - kcalTarget * 1.1) / kcalTarget * 200));
    return { day, score: Math.round(workout * 0.5 + waterPct * 0.25 + foodPct * 0.25), workout, water: waterPct, food: foodPct, rest };
  });
  return { today, days: rows, kcalTarget };
}

const prefsInput = z.object({ trainTime: z.enum(['morning', 'midday', 'evening']).optional(), activityLevel: z.enum(['sedentary', 'light', 'active']).optional(), sessionMinutes: z.union([z.literal(10), z.literal(20), z.literal(30), z.literal(45)]).optional(),
  nickname: z.string().trim().max(30).optional(), bodyPreferences: bodyPreferencesSchema.optional(),
  // Personal tab "Edit plan": goal + level change the plan from today (rule plan is rebuilt on read; finished days stay done).
  goal: z.enum(['general_fitness', 'build_strength', 'build_muscle', 'improve_endurance']).optional(), weightGoal: z.enum(['lose', 'maintain', 'gain']).optional(),
  experience: z.enum(['beginner', 'intermediate', 'advanced']).optional() }).strict();
export async function getPrefs(userId: string) {
  const profile = await prisma.fitnessProfile.findUnique({ where: { userId } });
  if (!profile) throw new ApiError(400, 'COMPLETE_PROFILE_FIRST');
  return { bodyPreferences: readBodyPreferences(profile.bodyPreferences) };
}
export async function savePrefs(userId: string, raw: unknown) {
  const input = prefsInput.parse(raw);
  const saved = await prisma.fitnessProfile.updateMany({ where: { userId }, data: { ...input, ...(input.nickname !== undefined ? { nickname: input.nickname.normalize('NFC') } : {}) } });
  if (!saved.count) throw new ApiError(400, 'COMPLETE_PROFILE_FIRST');
  // In-app reminders at the user's usual training time (7:00 / 12:00 / 18:00); push stays opt-in.
  if (input.trainTime) {
    const reminderMinute = { morning: 7 * 60, midday: 12 * 60, evening: 18 * 60 }[input.trainTime];
    await prisma.notificationPreference.upsert({ where: { userId }, create: { userId, enabled: true, reminders: true, reminderMinute }, update: { reminderMinute } });
  }
  return input;
}

export async function setProgram(userId: string, raw: unknown) {
  const { program } = z.object({ program: z.enum(PROGRAMS) }).strict().parse(raw);
  if (program === 'gym_beginner') await requireTrainingPlace('gym', userId);
  await prisma.$transaction(async tx => {
    const p = await tx.fitnessProfile.findUniqueOrThrow({ where: { userId } });
    if (p.program === program) return;
    const oldKey = `plan:position:${p.program}`, content = JSON.stringify({ week: p.planWeek, step: p.planStep, days: p.daysPerWeek });
    await tx.aiMemory.upsert({ where: { userId_key: { userId, key: oldKey } }, create: { userId, key: oldKey, content }, update: { content } });
    const saved = await tx.aiMemory.findUnique({ where: { userId_key: { userId, key: `plan:position:${program}` } } });
    const state = saved ? z.object({ week: z.number().int().min(1), step: z.number().int().min(-1).max(8), days: z.number().int().min(1).max(6) }).parse(JSON.parse(saved.content)) : null;
    await tx.fitnessProfile.update({ where: { userId }, data: { program, planWeek: state?.week ?? 1, planStep: state?.step ?? -1, daysPerWeek: state?.days ?? (program === 'four_day' ? 4 : program === 'gym_beginner' ? 3 : p.daysPerWeek) } }); // push_pull keeps the current days-per-week, same as personal
  });
  return { program };
}

// ---------- Water ----------
// Daily target: ~35 ml per kg body weight (common guidance for healthy adults), +500 ml on a day with a completed workout.
// Height does not change water needs directly; it is only used for BMI elsewhere.
export function waterTargetMl(weightKg: number | null, workedOut: boolean) {
  const base = Math.round(((weightKg ?? 60) * 35) / 50) * 50;
  return Math.min(5000, Math.max(1500, base + (workedOut ? 500 : 0)));
}
/** Saved daily goal wins; null keeps the body-weight formula. */
export function effectiveWaterMl(goalMl: number | null | undefined, weightKg: number | null, workedOut: boolean) {
  return goalMl == null ? waterTargetMl(weightKg, workedOut) : goalMl;
}
const waterGoalInput = z.object({ goalMl: z.union([z.null(), z.number().int().min(1000).max(6000).refine(n => n % 250 === 0, 'STEP')]) }).strict();
export function parseWaterGoal(raw: unknown) { return waterGoalInput.parse(raw); }
async function tz(userId: string) { return (await prisma.fitnessProfile.findUnique({ where: { userId }, select: { timezone: true } }))?.timezone ?? 'Asia/Yangon'; }
export async function waterSummary(userId: string, now = new Date()) {
  const zone = await tz(userId), today = civilDay(now, zone);
  const since = new Date(now.getTime() - 8 * 86400000);
  const [logs, weight, workout, profile] = await Promise.all([
    prisma.waterLog.findMany({ where: { userId, createdAt: { gte: since } }, orderBy: { createdAt: 'asc' } }),
    prisma.bodyMeasurement.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' }, select: { weightKg: true } }),
    prisma.workoutSession.findFirst({ where: { userId, status: 'completed', endedAt: { gte: new Date(now.getTime() - 36 * 3600000) } }, select: { endedAt: true }, orderBy: { endedAt: 'desc' } }),
    prisma.fitnessProfile.findUnique({ where: { userId }, select: { waterGoalMl: true } }),
  ]);
  const workedOut = !!workout?.endedAt && civilDay(workout.endedAt, zone) === today;
  const todayLogs = logs.filter(l => l.day === today);
  const week = Array.from({ length: 7 }, (_, i) => { const d = civilDay(new Date(now.getTime() - (6 - i) * 86400000), zone); return { day: d, ml: logs.filter(l => l.day === d).reduce((n, l) => n + l.ml, 0) }; });
  const autoMl = waterTargetMl(weight?.weightKg ?? null, workedOut);
  return { day: today, totalMl: todayLogs.reduce((n, l) => n + l.ml, 0), targetMl: effectiveWaterMl(profile?.waterGoalMl, weight?.weightKg ?? null, workedOut), goalMl: profile?.waterGoalMl ?? null, autoMl, weightKg: weight?.weightKg ?? null, workedOut,
    entries: todayLogs.map(l => ({ id: l.id, ml: l.ml, at: l.createdAt })).reverse(), week };
}
export async function setWaterGoal(userId: string, raw: unknown, now = new Date()) {
  const { goalMl } = parseWaterGoal(raw);
  const saved = await prisma.fitnessProfile.updateMany({ where: { userId }, data: { waterGoalMl: goalMl } });
  if (!saved.count) throw new ApiError(400, 'COMPLETE_PROFILE_FIRST');
  return waterSummary(userId, now);
}
export async function addWater(userId: string, raw: unknown, now = new Date()) {
  const { ml } = z.object({ ml: z.number().int().min(50).max(1500) }).strict().parse(raw);
  await prisma.waterLog.create({ data: { userId, ml, day: civilDay(now, await tz(userId)) } });
  return waterSummary(userId, now);
}
export async function undoWater(userId: string, now = new Date()) {
  const zone = await tz(userId);
  const last = await prisma.waterLog.findFirst({ where: { userId, day: civilDay(now, zone) }, orderBy: { createdAt: 'desc' } });
  if (last) await prisma.waterLog.delete({ where: { id: last.id } });
  return waterSummary(userId, now);
}

// ---------- Streak board (Target tab): training, water, food logging, meal photos ----------
export const MILESTONES = [3, 7, 14, 30, 60, 100];
const nextMilestone = (n: number) => MILESTONES.find(m => m > n) ?? n + 30;
function streakOf(flags: boolean[]) { // flags oldest → today; today may still be open, so a missing today does not break it
  let cur = 0; for (let i = flags.length - 1; i >= 0; i--) { if (flags[i]) cur++; else if (i === flags.length - 1) continue; else break; }
  let best = 0, run = 0; for (const f of flags) { run = f ? run + 1 : 0; best = Math.max(best, run); }
  return { current: cur, best, next: nextMilestone(cur) };
}
export async function streakBoard(userId: string, now = new Date()) {
  const [profile, weight, game] = await Promise.all([prisma.fitnessProfile.findUnique({ where: { userId } }),
    prisma.bodyMeasurement.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' }, select: { weightKg: true } }), prisma.gameState.findUnique({ where: { userId }, select: { weekdays: true } })]);
  const zone = profile?.timezone ?? 'Asia/Yangon', today = civilDay(now, zone);
  const days = Array.from({ length: 90 }, (_, i) => addDay(today, i - 89));
  const since = new Date(now.getTime() - 91 * 86400000);
  const [water, food, sessions] = await Promise.all([
    prisma.waterLog.findMany({ where: { userId, day: { in: days } }, select: { day: true, ml: true } }),
    prisma.foodLog.findMany({ where: { userId, day: { in: days } }, select: { day: true, kcal: true, source: true } }),
    prisma.workoutSession.findMany({ where: { userId, status: 'completed', endedAt: { gte: since } }, select: { endedAt: true, completionPct: true } })]);
  let kcalTarget = 2000; try { kcalTarget = (await energySummary(userId)).targetIntake ?? 2000; } catch { /* profile incomplete */ }
  const planned = (game?.weekdays as number[] | undefined) ?? [];
  const rows = days.map(day => {
    const ml = water.filter(w => w.day === day).reduce((a, w) => a + w.ml, 0);
    const workedOut = sessions.some(x => x.endedAt && civilDay(x.endedAt, zone) === day);
    const wt = effectiveWaterMl(profile?.waterGoalMl, weight?.weightKg ?? null, workedOut);
    const meals = food.filter(f => f.day === day), kcal = meals.reduce((a, f) => a + f.kcal, 0);
    const pcts = sessions.filter(x => x.endedAt && civilDay(x.endedAt, zone) === day).map(x => x.completionPct ?? 100);
    return { day, waterPct: Math.min(100, Math.round(ml / wt * 100)), meals: meals.length, photos: meals.filter(f => f.source === 'photo').length,
      kcalPct: Math.round(kcal / kcalTarget * 100), workoutPct: pcts.length ? Math.max(...pcts) : null, planned: planned.includes(weekday(day)) };
  });
  const water30 = streakOf(rows.map(r => r.waterPct >= 100));
  const meals30 = streakOf(rows.map(r => r.meals >= 2));
  const photos30 = streakOf(rows.map(r => r.photos >= 1));
  // training: planned days must be trained (≥ 60%); rest days never break the chain
  const trainingFlags = rows.filter(r => r.planned || r.workoutPct !== null).map(r => (r.workoutPct ?? 0) >= 60);
  const training = streakOf(trainingFlags);
  return { today, kcalTarget, grid: rows.slice(-35), streaks: { training, water: water30, meals: meals30, photos: photos30 }, milestones: MILESTONES };
}
