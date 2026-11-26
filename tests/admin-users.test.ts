import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { createTraining } from '../src/server/training';
import { getPlan } from '../src/server/plan';
import { deleteUser, listUsers } from '../src/server/admin-users';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const prefix = `admdel-${Date.now()}`;
afterAll(async () => { await prisma.adminGrant.deleteMany({ where: { email: { startsWith: prefix } } }); await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); });
const intake = { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false };

test('CMS delete removes the account and all owned data, needs the exact email, and leaves other users alone', async () => {
  const a = `${prefix}-a`, b = `${prefix}-b`;
  for (const id of [a, b]) { await prisma.user.create({ data: { id, name: id, email: `${id}@example.test` } }); await saveIntake(id, intake); }
  await prisma.adminGrant.create({ data: { email: `${a}@example.test` } });
  const plan = await getPlan(a, 'home'); const d = plan.days[0];
  await createTraining(a, 'free', { name: 'Day 1', location: 'home', program: { key: plan.program, day: 1 }, exercises: d.items.map(i => ({ exerciseId: i.id, sets: Math.min(8, i.sets * (i.perSide && i.unit === 'seconds' ? 2 : 1)), reps: i.target, restSeconds: Math.max(10, i.rest), targetKg: 0, timed: i.unit === 'seconds' })) });

  expect((await listUsers(prefix)).users.map(u => u.id).sort()).toEqual([a, b]);
  await expect(deleteUser({ userId: a, confirmEmail: `${b}@example.test` })).rejects.toMatchObject({ code: 'CONFIRM_MISMATCH' });
  expect(await prisma.user.count({ where: { id: a } })).toBe(1);

  await deleteUser({ userId: a, confirmEmail: ` ${a.toUpperCase()}@EXAMPLE.TEST ` });
  expect(await prisma.user.count({ where: { id: a } })).toBe(0);
  expect(await prisma.fitnessProfile.count({ where: { userId: a } })).toBe(0);
  expect(await prisma.workoutSession.count({ where: { userId: a } })).toBe(0);
  expect(await prisma.workoutPlan.count({ where: { userId: a } })).toBe(0);
  expect(await prisma.adminGrant.count({ where: { email: `${a}@example.test` } })).toBe(0);
  expect(await prisma.fitnessProfile.count({ where: { userId: b } })).toBe(1);
  await expect(deleteUser({ userId: a, confirmEmail: `${a}@example.test` })).rejects.toMatchObject({ code: 'NOT_FOUND' });
});
