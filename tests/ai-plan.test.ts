import { afterAll, beforeAll, expect, test } from 'vitest';
import http from 'node:http';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { getPlan } from '../src/server/plan';
import { startPlanJob, checkPlan } from '../src/server/ai-plan';
import { readJob } from '../src/server/ai-plan-store';
import { activatePackage } from '../src/server/billing';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';
import { groupOf } from '../src/shared/plan';

// A fake OpenAI-compatible gateway that streams a plan (no paid model call).
const prefix = `aiplan-${Date.now()}`; let server: http.Server; let reply = '';
beforeAll(async () => {
  server = http.createServer((req, res) => { let body = ''; req.on('data', c => body += c); req.on('end', () => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const parts = reply.match(/.{1,40}/gs) ?? [];
    for (const p of parts) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`);
    res.end('data: [DONE]\n\n'); }); });
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  process.env.LLM_BASE_URL = `http://127.0.0.1:${port}/v1`; process.env.LLM_API_KEY = 'test'; process.env.LLM_MODEL = 'fake-pt';
});
afterAll(async () => { server.close(); delete process.env.LLM_BASE_URL; await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); });
const intake = { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false };
const day = (ids: string[]) => ({ focus: 'full', blocks: [{ rounds: 3, restBetweenRoundsSec: 30, exercises: ids.map(id => ({ id, workSec: 40, restAfterSec: 20 })) }] });

test('LLM plan: streamed, checked, saved, and used by the plan screen', async () => {
  reply = JSON.stringify({ rationale: 'Steady start for week 1.', days: [day(['vid-sumo-squat', 'vid-bicycle-crunch', 'curated-knee-push', 'vid-reverse-lunge', 'vid-high-knees']), day(['vid-jumping-jacks', 'curated-plank', 'vid-reverse-crunch', 'vid-mountain-climbers', 'vid-butt-kicks']), day(['vid-shadow-boxing', 'vid-knee-to-elbow', 'curated-squat', 'vid-arm-circles', 'not-a-real-id'])] });
  const id = `${prefix}-u`; await prisma.user.create({ data: { id, name: 'U', email: `${id}@example.test` } }); await saveIntake(id, intake);
  // no free mode: a paid package unlocks AI plan updates and the full plan, as for a real user
  await activatePackage(id, 'pkg-month', `${prefix}-month`);
  await startPlanJob(id, 1, 'home', 'first');
  for (let i = 0; i < 100 && (await readJob(id))?.status === 'running'; i++) await new Promise(r => setTimeout(r, 50));
  const job = await readJob(id); expect(job?.status).toBe('done'); expect(job?.progress).toBe(100);
  const plan = await getPlan(id, 'home');
  expect(plan.source).toBe('ai'); expect(plan.aiRationale).toContain('Steady');
  // the LLM's day is kept in its order; a "full" day without a back move gets one in place of a repeated group (owner rule 2026-12-04)
  const ids0 = plan.days[0].items.map(i => i.id);
  expect(ids0.slice(0, 3)).toEqual(['vid-sumo-squat', 'vid-bicycle-crunch', 'curated-knee-push']); expect(ids0).toHaveLength(5);
  const lib0 = await prisma.exercise.findMany({ where: { id: { in: ids0 } } });
  expect(new Set(lib0.map(e => groupOf({ primaryMuscles: e.primaryMuscles as string[] })))).toEqual(new Set(['legs', 'core', 'chest', 'back']));
  expect(plan.days[0].items[0]).toMatchObject({ sets: 3, target: 40, unit: 'seconds', rest: 20 });
  expect(plan.days[2].items.some(i => i.id === 'not-a-real-id')).toBe(false);
});

test('thin check: unknown ids, wrong place, red-line jumping and player limits', () => {
  const catalog = [
    { id: 'a', name: 'A', muscles: [], secondary: [], equipment: ['body weight'], place: ['home'], tracking: 'timed', level: 'beginner', tags: ['jumping'], perSide: false, video: true },
    { id: 'b', name: 'B', muscles: [], secondary: [], equipment: ['body weight'], place: ['home'], tracking: 'timed', level: 'beginner', tags: [], perSide: true, oneSidedVideo: true, video: true },
    { id: 'g', name: 'G', muscles: [], secondary: [], equipment: ['machine'], place: ['gym'], tracking: 'reps', level: 'beginner', tags: [], perSide: false, video: true },
  ] as never[];
  const r = checkPlan({ days: [{ focus: 'full', blocks: [{ rounds: 9, exercises: [{ id: 'a', workSec: 200, restAfterSec: 1 }, { id: 'b', workSec: 30, restAfterSec: 15 }, { id: 'g', reps: 10, restAfterSec: 60 }, { id: 'zzz', workSec: 30, restAfterSec: 10 }] }] }] },
    { days: 1, minutes: 20, location: 'home', catalog, health: ['pregnancy'], protectedTags: new Set() });
  const ex = r.plan.days[0].blocks[0].exercises.map(e => e.id);
  expect(ex).toEqual(['b']); expect(r.plan.days[0].blocks[0].rounds).toBe(4);
  expect(r.problems.join(' ')).toMatch(/"a"|"g"|"zzz"/);
});
test('keeps a Burmese rationale only when it is Burmese script (English is the fallback)', () => {
  const catalog = [{ id: 'b', name: 'B', muscles: [], secondary: [], equipment: ['body weight'], place: ['home'], tracking: 'timed', level: 'beginner', tags: [], perSide: false, video: true }] as never[];
  const day = { focus: 'full', blocks: [{ rounds: 2, exercises: [{ id: 'b', workSec: 30, restAfterSec: 15 }] }] };
  const ctx = { days: 1, minutes: 10, location: 'home' as const, catalog, health: [], protectedTags: new Set<string>() };
  expect(checkPlan({ rationale: 'Easy week.', rationaleMy: 'လွယ်ကူသော အပတ်။', days: [day] } as never, ctx).plan.rationaleMy).toBe('လွယ်ကူသော အပတ်။');
  expect(checkPlan({ rationale: 'Easy week.', rationaleMy: 'Easy week.', days: [day] } as never, ctx).plan.rationaleMy).toBe('');
});

test('gateway bodies that are not a clean event-stream still yield the plan text, or a short shape-only reason', async () => {
  const { readCompletion } = await import('../src/server/ai-plan');
  const msg = JSON.stringify({ choices: [{ message: { content: '{"days":[]}' } }] });
  expect(readCompletion(msg, 'application/json')).toBe('{"days":[]}');
  expect(readCompletion(`1f4\r\n${msg}\r\n0\r\n`, 'application/json')).toBe('{"days":[]}'); // stray chunk framing
  const sse = ['data: {"choices":[{"delta":{"content":"{\\"da"}}]}', 'data: {"choices":[{"delta":{"content":"ys\\":[]}"}}]}', 'data: [DONE]'].join('\n');
  expect(readCompletion(sse, 'text/plain')).toBe('{"days":[]}');
  expect(() => readCompletion('1 upstream error', 'text/plain; charset=utf-8')).toThrow('GATEWAY_BODY text/plain "1 upstream e"');
});

test('length is checked as the player runs it: long LLM rests do not make a short gym day pass as 45 min', async () => {
  const { checkPlan, compactCatalog } = await import('../src/server/ai-plan');
  const catalog = compactCatalog(await prisma.exercise.findMany());
  const ids = ['gym-hip-thrust', 'gym-lying-leg-curl', 'gym-seated-calf-raise', 'gym-hip-adduction'];
  const day = { focus: 'lower', blocks: [{ rounds: 4, restBetweenRoundsSec: 60, exercises: ids.map(id => ({ id, reps: 8, restAfterSec: 90 })) }] };
  const short = checkPlan({ rationale: 'x', days: [day] }, { days: 1, minutes: 45, location: 'gym', catalog, health: [], protectedTags: new Set() });
  expect(short.problems.join(' ')).toMatch(/plays about \d+ min in the app but the user chose 45 min: add moves or rounds/);
  const { itemsFromBlocks, minutesFor, fillToMinutes } = await import('../src/shared/plan');
  const items = itemsFromBlocks(short.plan.days[0].blocks);
  expect(minutesFor(items)).toBeLessThan(34);
  expect(minutesFor(fillToMinutes(items, 45, 2))).toBeGreaterThan(minutesFor(items)); // safety net adds rounds
});
