import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { createTraining } from '../src/server/training';
import { getPlan, swapExercise } from '../src/server/plan';
import { availableAt, hasCollectionVideo } from '../src/shared/exercise-place';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

// DEV-PER-04 (a swap in one day must not change another day) and DEV-PER-05 (a finished day keeps the moves it was played with).
const prefix = `plan-day-${Date.now()}`;
afterAll(async () => { await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); });
const intake = { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false };
const newUser = async (name: string) => { const id = `${prefix}-${name}`; await prisma.user.create({ data: { id, name, email: `${id}@example.test` } }); await saveIntake(id, intake); return id; };

test('swap is saved for one day: another day that holds the same move keeps it', async () => {
  const id = await newUser('swap');
  const plan = await getPlan(id, 'home');
  // find two days that hold the same move (the home plan repeats the "full" day)
  const pair = plan.days.flatMap(a => plan.days.filter(b => b.day !== a.day).map(b => ({ a, b, shared: a.items.find(i => b.items.some(x => x.id === i.id)) }))).find(x => x.shared);
  expect(pair, 'the default home plan repeats a move between two days').toBeTruthy();
  const { a: d2, b: d3, shared } = pair!;
  const all = await prisma.exercise.findMany();
  const taken = new Set(plan.days.flatMap(d => d.items.map(i => i.id)));
  const to = all.find(e => !taken.has(e.id) && availableAt({ id: e.id, equipment: e.equipment as string[] }, 'home') && hasCollectionVideo({ id: e.id, equipment: e.equipment as string[], videoUrl: e.videoUrl }));
  expect(to).toBeTruthy();
  const next = await swapExercise(id, { from: shared!.id, to: to!.id, location: 'home', day: d2.day });
  const n2 = next.days.find(d => d.day === d2.day)!, n3 = next.days.find(d => d.day === d3.day)!;
  expect(n2.items.map(i => i.id)).toContain(to!.id);
  expect(n2.items.find(i => i.id === to!.id)?.swappedFrom).toBe(shared!.id);
  expect(n3.items.map(i => i.id)).toEqual(d3.items.map(i => i.id));
  expect(n3.items.some(i => i.swappedFrom)).toBe(false);
  // undo is also per day
  const undone = await swapExercise(id, { from: shared!.id, to: null, location: 'home', day: d2.day });
  expect(undone.days.find(d => d.day === d2.day)!.items.map(i => i.id)).toEqual(d2.items.map(i => i.id));
  await expect(swapExercise(id, { from: shared!.id, to: to!.id, location: 'home', day: 0 })).rejects.toThrow();
});

test('a finished day keeps the moves it was played with and its length', async () => {
  const id = await newUser('done');
  const plan = await getPlan(id, 'home'), d1 = plan.days.find(d => d.day === 1)!;
  const session = await createTraining(id, 'free', { name: 'Day 1', location: 'home', program: { key: plan.program, day: 1 },
    exercises: d1.items.map(i => ({ exerciseId: i.id, sets: Math.min(8, i.sets * (i.perSide && i.unit === 'seconds' ? 2 : 1)), reps: i.target, restSeconds: Math.max(10, i.rest), targetKg: 0, timed: i.unit === 'seconds' })) });
  // finishing logs real sets, which make the rule plan prefer other moves for the next reads
  for (const [n, p] of session.prescriptions.entries()) await prisma.workoutSet.create({ data: { sessionId: session.id, exerciseId: p.exerciseId, setIndex: n, reps: p.reps, seconds: 30, weightKg: 0, completed: true } });
  await prisma.workoutSession.update({ where: { id: session.id }, data: { status: 'completed', endedAt: new Date() } });
  const after = await getPlan(id, 'home'), done = after.days.find(d => d.day === 1)!;
  expect(done.done).toBe(true);
  expect(done.items.map(i => i.id)).toEqual(d1.items.map(i => i.id));
  expect(done.items.map(i => i.sets)).toEqual(d1.items.map(i => i.sets));
  expect(done.minutes).toBe(d1.minutes);
});
