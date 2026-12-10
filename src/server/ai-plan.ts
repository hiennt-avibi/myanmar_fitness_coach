import { resolveTrainingPlace } from './training-modes';
import { activeCatalog } from './catalog';
import { canSpend, libraryFilter, refundCredits, reserveCredits, type CreditHold } from './billing';
import { prisma } from '@/shared/lib/prisma';
import { availableAt, hasCollectionVideo } from '@/shared/exercise-place';
import { gatewayConfigured } from './agent';
import { llmConfig, PLAN_PROMPT_DEFAULT } from './llm-config';
import { mirrorsSides } from '@/shared/sides';
import { DEMANDING_IDS } from '@/shared/workout-timing';
import { itemsFromBlocks, minutesFor, groupOf, groupsOf, COVER_GROUPS, type DaySplit } from '@/shared/plan';
import { persistDatabase } from './durability';
import { JOB_KEY, planKey, readJob, writeJob, type AiDay, type AiPlan, type PlanJob } from './ai-plan-store';

// LLM plan generation (owner decision 2026-11-14): the configured LLM designs each week like a personal trainer.
// App rules are given as guidance, not enforced; the server only keeps a thin layer so the app works and stays safe:
// valid exercise ids with video for the user's place, player limits, plausible length, and a few safety red lines.
// Runs detached on the server (the user may close the app); progress is real (stream bytes vs. expected size).

const running = new Set<string>();
const SAFETY_RED = ['heart', 'chestPain', 'dizziness', 'pregnancy'];

const intensityOf = (id: string, tags: string[] = []) => DEMANDING_IDS.has(id) || tags.includes('jumping') ? 'hard' : tags.includes('warmup') ? 'light' : 'moderate';

export function compactCatalog(all: Awaited<ReturnType<typeof prisma.exercise.findMany>>) {
  return all.map(e => {
    const x = { id: e.id, equipment: e.equipment as string[], videoUrl: e.videoUrl, tags: e.tags as string[], cmsManaged: e.cmsManaged };
    const place = [availableAt(x, 'home') ? 'home' : null, availableAt(x, 'gym') ? 'gym' : null].filter(Boolean);
    return { id: e.id, name: e.name.split('—')[0].trim(), group: groupOf({ primaryMuscles: e.primaryMuscles as string[] }), groups: groupsOf({ primaryMuscles: e.primaryMuscles as string[] }), muscles: e.primaryMuscles, secondary: e.secondaryMuscles, equipment: e.equipment, place, tracking: e.tracking, level: e.difficulty, tags: e.tags, perSide: !!(e.guidance as { perSide?: boolean } | null)?.perSide, oneSidedVideo: mirrorsSides(e.id), intensity: intensityOf(e.id, e.tags as string[]), video: hasCollectionVideo(x) };
  });
}

async function buildInput(userId: string, week: number, location: 'home' | 'gym') {
  let [p, weight, all, sessions] = await Promise.all([
    prisma.fitnessProfile.findUniqueOrThrow({ where: { userId } }),
    prisma.bodyMeasurement.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' }, select: { weightKg: true } }),
    prisma.exercise.findMany({ where: activeCatalog }),
    prisma.workoutSession.findMany({ where: { userId, status: 'completed', programDay: { not: null }, endedAt: { gte: new Date(Date.now() - 10 * 86400000) } }, include: { feedback: true }, orderBy: { endedAt: 'asc' } }),
  ]);
  const previous = await prisma.aiMemory.findUnique({ where: { userId_key: { userId, key: planKey(p.program, location, week - 1) } } });
  // Owner check 2026-12-03: the plan also knows the chosen training weekdays (onboarding / Training schedule) and the
  // moves the user swapped out in Personal plan, so a new week keeps their choices instead of undoing them.
  const [game, swapRow] = await Promise.all([prisma.gameState.findUnique({ where: { userId }, select: { weekdays: true } }),
    prisma.aiMemory.findUnique({ where: { userId_key: { userId, key: `plan:swaps:${p.program}:${location}` } } })]);
  const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const trainingWeekdays = ((game?.weekdays as number[] | undefined) ?? []).filter(d => d >= 0 && d <= 6).sort((a, b) => a - b).map(d => WD[d]);
  let swapped: { replaced: string; with: string }[] = [];
  try { swapped = Object.entries(JSON.parse(swapRow?.content ?? '{}') as Record<string, string>).slice(0, 20).map(([from, to]) => ({ replaced: from.replace(/^d\d+:/, ''), with: to })); } catch { /* ignore a broken row */ }
  const body = (p.bodyPreferences ?? {}) as { protectedAreas?: string[]; focusAreas?: string[] };
  const allowed = await libraryFilter(userId); all = all.filter(allowed); // the AI sees only moves this package may use
  const screening = (p.screening ?? {}) as Record<string, boolean>;
  const user = {
    age: p.birthYear ? new Date().getUTCFullYear() - p.birthYear : null, sex: p.sex, heightCm: p.heightCm, weightKg: weight?.weightKg ?? null,
    goal: p.goal, weightGoal: p.weightGoal, experience: p.experience, activityLevel: p.activityLevel, trainingLocation: location,
    equipment: p.equipment, daysPerWeek: p.daysPerWeek, sessionMinutes: p.sessionMinutes, focusAreas: body.focusAreas ?? [], protectedAreas: body.protectedAreas ?? [],
    health: Object.entries(screening).filter(([, v]) => v).map(([k]) => k), limitationsText: (p.limitations ?? '').slice(0, 300),
    trainingWeekdays, userSwaps: swapped,
  };
  const lastWeek = sessions.map(s => ({ day: s.programDay, completionPct: s.completionPct, felt: s.feedback?.difficulty ?? null, pain: s.feedback?.pain ?? false }));
  return { p, user, catalog: compactCatalog(all), all, lastWeek, previous: previous?.content ?? null };
}

const SCHEMA = `Return ONLY one JSON object, no markdown:
{"rationale": "<= 2 short sentences for the user about why this week looks like this, in English",
 "rationaleMy": "the same sentences in natural Myanmar (Burmese) Unicode; keep common English fitness terms",
 "days": [ {"focus": "full|upper|lower|legs|core|cardio|push|pull",
            "blocks": [ {"rounds": <1-5>, "restBetweenRoundsSec": <0-120>,
                         "exercises": [ {"id": "<catalogue id>", "workSec": <timed moves; per side if oneSidedVideo>, "reps": <rep moves>, "restAfterSec": <5-120>} ] } ],
            "stretches": ["<catalogue id tagged cooldown>", "<another>"] } ]}
Exactly ${'${days}'} days. At home every move is timed (give workSec, not reps); in the gym use reps for rep moves. Use only catalogue ids whose "place" includes the user's trainingLocation and "video" is true.
Stretches: for each day list up to 8 different catalogue moves tagged "cooldown", best first, that stretch the muscles that day's blocks train most (the app plays as many as fit about 20% of the workout time) (legs day: leg stretches; upper day: shoulder/chest/back stretches). They play after the workout and do not count toward the minutes, so never put "cooldown" moves inside blocks.`;

async function callLlm(messages: { role: string; content: string }[], expectedChars: number, onProgress: (f: number) => Promise<void>) {
  const llm = await llmConfig();
  const res = await fetch(`${llm.baseUrl}/chat/completions`, { method: 'POST', headers: { Authorization: `Bearer ${llm.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: llm.model, messages, max_tokens: 4000, temperature: 0.3, stream: true }), signal: AbortSignal.timeout(180000), cache: 'no-store' });
  if (!res.ok || !res.body) throw new Error('GATEWAY_UNAVAILABLE');
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('event-stream')) { const out = readCompletion(await res.text(), type); await onProgress(1); return out; }
  const reader = res.body.getReader(), dec = new TextDecoder(); let buf = '', out = '', last = 0; const t0 = Date.now();
  // progress = received share of the expected answer; while the model is still thinking, time alone moves it gently (max 45%)
  const frac = () => Math.min(0.97, Math.max(out.length / expectedChars, 0.45 * (1 - Math.exp(-(Date.now() - t0) / 15000))));
  const timer = setInterval(() => { const f = frac(); if (f - last >= 0.02) { last = f; void onProgress(f); } }, 700);
  try {
  for (;;) {
    const { value, done } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split('\n'); buf = lines.pop() ?? '';
    for (const line of lines) {
      const t = line.trim(); if (!t.startsWith('data:')) continue; const data = t.slice(5).trim(); if (data === '[DONE]') continue;
      try { out += JSON.parse(data).choices?.[0]?.delta?.content ?? ''; } catch { /* keep-alive */ }
    }
    const f = frac();
    if (f - last >= 0.02) { last = f; await onProgress(f); }
  }
  } finally { clearInterval(timer); }
  await onProgress(1); return out;
}

/** A non-"event-stream" gateway body: plain JSON, SSE lines sent with another content type, or JSON with stray
 *  framing around it (e.g. chunk sizes). Throws a short, secret-free description of the body shape otherwise. */
export function readCompletion(raw: string, type = '') {
  const piece = (j: { choices?: { delta?: { content?: string }; message?: { content?: string } }[] }) => j.choices?.[0]?.delta?.content ?? j.choices?.[0]?.message?.content ?? '';
  if (/^\s*data:/m.test(raw)) {
    let out = '';
    for (const line of raw.split('\n')) { const t = line.trim(); if (!t.startsWith('data:')) continue; const d = t.slice(5).trim(); if (d === '[DONE]') continue; try { out += piece(JSON.parse(d)); } catch { /* keep-alive */ } }
    if (out) return out;
  }
  const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
  if (start >= 0 && end > start) { try { return String(piece(JSON.parse(raw.slice(start, end + 1)))); } catch { /* described below */ } }
  throw new Error(`GATEWAY_BODY ${type.split(';')[0] || 'no-type'} ${JSON.stringify(raw.slice(0, 12))}`);
}

function parsePlan(text: string) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('NOT_JSON');
  return JSON.parse(text.slice(start, end + 1)) as { rationale?: string; rationaleMy?: string; days?: AiDay[] };
}

/** Thin check: returns a cleaned plan and the problems found (for one LLM retry). */
export function checkPlan(raw: { rationale?: string; rationaleMy?: string; days?: AiDay[] }, ctx: { days: number; minutes: number; location: 'home' | 'gym'; catalog: ReturnType<typeof compactCatalog>; health: string[]; protectedTags: Set<string> }) {
  const problems: string[] = []; const byId = new Map(ctx.catalog.map(c => [c.id, c]));
  const red = ctx.health.some(h => SAFETY_RED.includes(h));
  const usable = (id: string) => { const c = byId.get(id); return !!c && c.video && c.place.includes(ctx.location) && !(c.tags as string[]).some(t => ctx.protectedTags.has(t) || (red && t === 'jumping')); };
  const days = (raw.days ?? []).slice(0, ctx.days).map((d, i) => {
    const used = new Set<string>(); // a move once per day: the app merges repeats into back-to-back sets
    const blocks = (d.blocks ?? []).map(b => {
      const exercises = (b.exercises ?? []).filter(x => { const ok = usable(x.id); if (!ok) problems.push(`day ${i + 1}: "${x.id}" is not usable for this user`); if (ok && used.has(x.id)) { problems.push(`day ${i + 1}: "${x.id}" is used twice; use each move once per day`); return false; } used.add(x.id); return ok; }).map(x => {
        // Home clips always run on a timer in the player (a circuit), so every Home move is timed.
        const c = byId.get(x.id)!, timed = c.tracking === 'timed' || ctx.location === 'home';
        // timed: only one-sided clips run per side (two paired sets); rep moves keep the catalogue flag
        const perSide = timed ? !!c.oneSidedVideo : c.perSide;
        const maxRounds = perSide ? 4 : 8;
        const out: { id: string; workSec?: number; reps?: number; restAfterSec: number; perSide: boolean; _max: number } = { id: x.id, restAfterSec: Math.min(120, Math.max(5, Math.round(x.restAfterSec ?? 15))), perSide, _max: maxRounds };
        if (timed) out.workSec = Math.min(90, Math.max(10, Math.round(x.workSec ?? (x.reps ? x.reps * 3 : 30)))); else out.reps = Math.min(30, Math.max(3, Math.round(x.reps ?? 10)));
        return out;
      });
      const rounds = Math.max(1, Math.min(Math.round(b.rounds ?? 1), ...exercises.map(e => e._max), 8));
      return { rounds, restBetweenRoundsSec: Math.min(120, Math.max(0, Math.round(b.restBetweenRoundsSec ?? 30))), exercises: exercises.map(({ _max, ...e }) => { void _max; return e; }) };
    }).filter(b => b.exercises.length);
    // length as the player really runs it (app rests 10-45 s, ~3 s per rep), not the LLM's own rest hints
    const min = minutesFor(itemsFromBlocks(blocks));
    if (!blocks.length) problems.push(`day ${i + 1} has no usable exercises`);
    else if (min < ctx.minutes * 0.75 || min > ctx.minutes * 1.3) problems.push(`day ${i + 1} plays about ${min} min in the app but the user chose ${ctx.minutes} min: ${min < ctx.minutes ? 'add moves or rounds' : 'remove moves or rounds'} (timed moves rest 10-45 s; rep sets rest restAfterSec, 45-120 s)`);
    // owner rule 2026-12-04: a day trains every muscle group its focus names (push = chest + shoulders + arms ...),
    // when the catalogue has a usable main move of that group; warm-up / cool-down moves do not count
    const focus = String(d.focus ?? 'full').slice(0, 20), split = (focus === 'lower' ? 'legs' : focus) as DaySplit;
    const main = (id: string) => { const c = byId.get(id); return c && !(c.tags as string[]).some(t => t === 'warmup' || t === 'cooldown') ? c.group : null; };
    const have = new Set(blocks.flatMap(b => b.exercises.map(x => main(x.id))));
    for (const g of COVER_GROUPS[split] ?? []) if (blocks.length && !have.has(g)) {
      const options = ctx.catalog.filter(c => usable(c.id) && main(c.id) === g).slice(0, 4).map(c => c.id);
      if (options.length) problems.push(`day ${i + 1} (focus ${focus}) has no ${g} move; add one, e.g. ${options.join(', ')}`);
    }
    // closing stretches the LLM chose for this day: usable, tagged cooldown, not already in the blocks (getPlan re-checks the package)
    const stretches = [...new Set((d.stretches ?? []).map(String))].filter(id => usable(id) && (byId.get(id)!.tags as string[]).includes('cooldown') && !used.has(id)).slice(0, 8);
    return { focus, blocks, stretches };
  });
  if (days.length < ctx.days) problems.push(`need exactly ${ctx.days} days, got ${days.length}`);
  // The Myanmar rationale is kept only when it really is Burmese script; otherwise the English one is the fallback.
  const my = String(raw.rationaleMy ?? '').slice(0, 600);
  return { plan: { rationale: String(raw.rationale ?? '').slice(0, 400), rationaleMy: /[က-႟]/.test(my) ? my : '', days }, problems };
}

export async function startPlanJob(userId: string, week: number, location: 'home' | 'gym', kind: 'first' | 'next') {
  location = await resolveTrainingPlace(location, userId);
  // Package feature + credits: without them the rule plan stays (no LLM job); one plan update costs its credits when done.
  if (!await gatewayConfigured() || running.has(userId) || !await canSpend(userId, 'ai_plan')) return readJob(userId);
  const job: PlanJob = { week, location, status: 'running', progress: 2, stage: 'prepare', startedAt: new Date().toISOString(), kind };
  await writeJob(userId, job); running.add(userId);
  void runJob(userId, job).finally(() => running.delete(userId));
  return job;
}

async function runJob(userId: string, job: PlanJob) {
  const set = async (patch: Partial<PlanJob>) => { Object.assign(job, patch); await writeJob(userId, job); };
  let hold: CreditHold = null;
  try {
    hold = await reserveCredits(userId, 'ai_plan'); // one plan update; returned if the job fails
    const { p, user, catalog, lastWeek, previous } = await buildInput(userId, job.week, job.location);
    const { programSplits } = await import('@/shared/plan');
    const days = programSplits(p.program as 'personal', p.daysPerWeek, job.location).length;
    const protectedTags = new Set((user.protectedAreas as string[]).flatMap(a => ({ knees: ['knee-loaded', 'jumping'], back: ['back-loaded'], shoulders: ['overhead'], wrists: ['wrist-loaded'] } as Record<string, string[]>)[a] ?? []));
    await set({ progress: 8, stage: 'thinking' });
    // editable part from the CMS "AI" tab (empty = default); the week number and the JSON schema are always added
    const llm = await llmConfig();
    const system = `${llm.planPrompt.trim() || PLAN_PROMPT_DEFAULT}\nWeek to design: ${job.week}.\n${SCHEMA.replace('${days}', String(days))}`;
    const data = JSON.stringify({ user, week: job.week, lastWeekResults: lastWeek, previousWeekPlan: previous ? JSON.parse(previous).days : null, catalogue: catalog });
    const messages = [{ role: 'system', content: system }, { role: 'user', content: data }];
    const expected = 260 + days * Math.max(360, Math.round((p.sessionMinutes ?? 20) * 18)); // compact JSON day (~70 chars per move, more moves for longer sessions) + rationale
    let text = await callLlm(messages, expected, f => set({ progress: Math.round(8 + f * 80) }));
    await set({ progress: 90, stage: 'checking' });
    const ctx = { days, minutes: p.sessionMinutes, location: job.location, catalog, health: user.health, protectedTags };
    let checked = checkPlan(parsePlan(text), ctx);
    if (checked.problems.length) {
      await set({ progress: 91, stage: 'thinking' });
      text = await callLlm([...messages, { role: 'assistant', content: text }, { role: 'user', content: `Please fix these problems and return the full JSON again: ${checked.problems.slice(0, 12).join('; ')}` }], expected, f => set({ progress: Math.round(91 + f * 5) }));
      checked = checkPlan(parsePlan(text), ctx);
    }
    // A day that is empty or missing after the checks plays the rule plan for that day (getPlan merges per day), so a
    // single bad day no longer throws away the whole AI week. Only a week with no usable day fails; the reason is a
    // short, secret-free shape note for diagnosis.
    const usable = checked.plan.days.slice(0, days).filter(d => d.blocks.length).length;
    if (!usable) throw new Error(`PLAN_INVALID ${checked.plan.days.length}/${days} ${String(checked.problems[0] ?? '').slice(0, 40)}`);
    checked.plan.days = checked.plan.days.slice(0, days);
    await set({ progress: 97, stage: 'saving' });
    const plan: AiPlan = { week: job.week, location: job.location, rationale: checked.plan.rationale, rationaleMy: checked.plan.rationaleMy || undefined, days: checked.plan.days as AiDay[], model: llm.model, createdAt: new Date().toISOString() };
    const key = planKey(p.program, job.location, job.week), content = JSON.stringify(plan);
    await prisma.aiMemory.upsert({ where: { userId_key: { userId, key } }, create: { userId, key, content }, update: { content } });
    await set({ progress: 100, stage: 'done', status: 'done', finishedAt: new Date().toISOString(), seen: false });
  } catch (e) {
    // the rule-based plan stays in use; the user is told the default plan is ready
    const { logSupport } = await import('./support-log'); await logSupport(userId, 'ai', 'AI_PLAN_FAILED', e instanceof Error ? e.message : 'error');
    await refundCredits(hold);
    await set({ status: 'failed', stage: 'failed', progress: 100, finishedAt: new Date().toISOString(), seen: false, reason: e instanceof Error ? e.message.slice(0, 60) : 'error' }).catch(() => {});
  } finally { await persistDatabase().catch(() => {}); }
}

/** After a finished workout: when every day of the week is done, close the week and design the next one. */
export async function afterWorkout(userId: string) {
  try {
    const p = await prisma.fitnessProfile.findUnique({ where: { userId } }); if (!p?.onboarded || p.intakeVersion !== 1) return;
    const location = p.trainingLocation === 'gym' ? 'gym' : 'home';
    const { getPlan } = await import('./plan'); const plan = await getPlan(userId, location);
    if (!plan.days.length || !plan.days.every(d => d.done)) return;
    const { saveWeekReview } = await import('./adaptation');
    await saveWeekReview(userId, { energy: 3, sleep: 3, soreness: 3, preference: 'same', minutes: p.sessionMinutes, expectedWeek: p.planWeek, finishWeek: true }).catch(() => null);
    const after = await prisma.fitnessProfile.findUnique({ where: { userId }, select: { planWeek: true } });
    if (after && after.planWeek > p.planWeek) await startPlanJob(userId, after.planWeek, location, 'next');
  } catch { /* plan generation is best effort; the rule plan remains */ }
}
export async function markJobSeen(userId: string) { const j = await readJob(userId); if (j && j.status !== 'running') await writeJob(userId, { ...j, seen: true }); return { ok: true }; }
export { JOB_KEY };
