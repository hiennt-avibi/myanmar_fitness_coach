import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { getPlan, setProgram, setWaterGoal, waterSummary } from '../src/server/plan';
import { saveIntake } from '../src/server/intake';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const prefix = `fb07-${Date.now()}`;
const intake = { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false };

afterAll(async () => { await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); await prisma.$disconnect(); });

test('setProgram push_pull is owner-scoped and restores the previous position', async () => {
  const a = `${prefix}-a`, b = `${prefix}-b`;
  await prisma.user.create({ data: { id: a, name: 'A', email: `${a}@example.test` } });
  await prisma.user.create({ data: { id: b, name: 'B', email: `${b}@example.test` } });
  await saveIntake(a, intake);
  await saveIntake(b, intake);
  await prisma.fitnessProfile.update({ where: { userId: a }, data: { planWeek: 2, planStep: 1, trainingLocation: 'gym' } });
  await setProgram(a, { program: 'push_pull' });
  const switched = await prisma.fitnessProfile.findUniqueOrThrow({ where: { userId: a } });
  expect(switched.program).toBe('push_pull');
  expect(switched.daysPerWeek).toBe(3);
  const plan = await getPlan(a, 'gym');
  expect(plan.program).toBe('push_pull');
  expect(plan.location).toBe('gym');
  expect(plan.days.slice(0, 3).map(d => d.split)).toEqual(['push', 'pull', 'push']);
  expect((await prisma.fitnessProfile.findUniqueOrThrow({ where: { userId: b } })).program).toBe('personal');
  await setProgram(a, { program: 'personal' });
  const back = await prisma.fitnessProfile.findUniqueOrThrow({ where: { userId: a } });
  expect(back.program).toBe('personal');
  expect(back.planWeek).toBe(2);
  expect(back.planStep).toBe(1);
});

test('water goal 2500 applies, null restores the formula, and out of range is rejected', async () => {
  const id = `${prefix}-w`;
  await prisma.user.create({ data: { id, name: 'W', email: `${id}@example.test` } });
  await saveIntake(id, intake);
  const set = await setWaterGoal(id, { goalMl: 2500 });
  expect(set.targetMl).toBe(2500);
  expect(set.goalMl).toBe(2500);
  expect((await waterSummary(id)).targetMl).toBe(2500);
  const reset = await setWaterGoal(id, { goalMl: null });
  expect(reset.goalMl).toBeNull();
  expect(reset.targetMl).toBe(reset.autoMl);
  await expect(setWaterGoal(id, { goalMl: 500 })).rejects.toThrow();
  await expect(setWaterGoal(id, { goalMl: 7000 })).rejects.toThrow();
  await expect(setWaterGoal(id, { goalMl: 2600 })).rejects.toThrow();
  await expect(setWaterGoal(id, { goalMl: 2450 })).rejects.toThrow();
  await expect(setWaterGoal(id, { goalMl: 2500, userId: 'other' })).rejects.toThrow();
});
