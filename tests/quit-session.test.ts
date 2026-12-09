import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { getPlan } from '../src/server/plan';
import { createTraining } from '../src/server/training';
import { finishSession, logSet } from '../src/server/services';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const prefix = `quit-${Date.now()}`;
const intake = {
  locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '',
  weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified',
  activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES,
  screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false,
};
afterAll(async () => { await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); await prisma.$disconnect(); });

async function member(suffix: string) {
  const id = prefix + suffix;
  await prisma.user.create({ data: { id, name: 'Quit', email: `${id}@example.test` } });
  await saveIntake(id, intake);
  return id;
}
const squat = () => prisma.exercise.findUniqueOrThrow({ where: { canonicalId: 'bodyweight-squat' } }).then(row => row.id);

test('quit: abandons with or without sets, counts no day, week, or credit, and a real finish still completes', async () => {
  const a = await member('a'), b = await member('b');
  const exerciseId = await squat();
  const open = await createTraining(a, 'free', { name: 'Day 1', location: 'home', program: { key: 'personal', day: 1 }, exercises: [{ exerciseId, sets: 2, reps: 10, restSeconds: 30, targetKg: 0 }] });
  await logSet(a, open.id, { exerciseId, setIndex: 0, reps: 10, weight: 0, unit: 'kg', restSeconds: 30 });
  await logSet(a, open.id, { exerciseId, setIndex: 1, reps: 10, weight: 0, unit: 'kg', restSeconds: 30 });
  const stopped = await finishSession(a, open.id, 'quit:later');
  expect(stopped.status).toBe('abandoned');
  expect(stopped.completionPct).toBeNull();
  expect(stopped.note).toBe('quit:later');
  expect(stopped.pausedAt).toBeNull();
  expect(stopped.endedAt).toBeTruthy();
  expect(stopped.reward).toEqual({ awarded: false, xp: 0, reason: 'quit' });
  expect(await prisma.workoutSet.count({ where: { sessionId: open.id } })).toBe(2);
  expect(await prisma.workoutCredit.count({ where: { sessionId: open.id } })).toBe(0);
  await expect(finishSession(a, open.id, 'quit:later')).rejects.toMatchObject({ code: 'WORKOUT_ENDED' });
  await expect(finishSession(b, open.id, 'quit:later')).rejects.toMatchObject({ status: 404 });
  const plan = await getPlan(a, 'home');
  expect(plan.week).toBe(1);
  expect(plan.completed).toBe(0);
  expect(plan.days.find(day => day.day === 1)?.done).toBe(false);

  const empty = await createTraining(a, 'free', { name: 'Looking', exercises: [{ exerciseId, sets: 1, reps: 8, restSeconds: 20, targetKg: 0 }] });
  const looking = await finishSession(a, empty.id, 'quit:looking');
  expect(looking.status).toBe('abandoned');
  expect(looking.reward.reason).toBe('quit');
  expect(await prisma.workoutSet.count({ where: { sessionId: empty.id } })).toBe(0);

  const pain = await createTraining(b, 'free', { name: 'Pain', program: { key: 'personal', day: 1 }, exercises: [{ exerciseId, sets: 1, reps: 8, restSeconds: 20, targetKg: 0 }] });
  const hurt = await finishSession(b, pain.id, 'quit:pain');
  expect(hurt.status).toBe('abandoned');
  expect(hurt.note).toBe('quit:pain');
  expect((await getPlan(b, 'home')).adaptive?.decision.reasons).toContain('pain');
  expect((await getPlan(b, 'home')).days.find(day => day.day === 1)?.done).toBe(false);

  const done = await createTraining(a, 'free', { name: 'Finish', exercises: [{ exerciseId, sets: 1, reps: 10, restSeconds: 20, targetKg: 0 }] });
  await logSet(a, done.id, { exerciseId, setIndex: 0, reps: 10, weight: 0, unit: 'kg', restSeconds: 20 });
  await prisma.workoutSession.update({ where: { id: done.id }, data: { startedAt: new Date(Date.now() - 120000) } });
  const finished = await finishSession(a, done.id, '');
  expect(finished.status).toBe('completed');
  expect(finished.reward.awarded).toBe(true);
  const sneaky = await finishSession(a, done.id, 'quit:later');
  expect(sneaky.status).toBe('completed');
  expect(sneaky.reward).toEqual({ awarded: false, xp: 0, reason: 'already_completed' });
  expect(await prisma.workoutCredit.count({ where: { sessionId: done.id } })).toBe(1);

  const follow = await createTraining(a, 'follow', { seconds: 300, focus: 'all', difficulty: 'beginner', equipment: ['body weight'], avoid: [], excludedIds: [], reviewedConstraints: true });
  const left = await finishSession(a, follow.id, 'quit:later');
  expect(left.status).toBe('abandoned');
  expect(left.reward).toEqual({ awarded: false, xp: 0, reason: 'quit' });
  expect(await prisma.workoutCredit.count({ where: { sessionId: follow.id } })).toBe(0);
});
