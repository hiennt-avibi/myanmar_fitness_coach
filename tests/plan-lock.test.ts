import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { createTraining } from '../src/server/training';
import { getPlan } from '../src/server/plan';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const prefix = `planlock-${Date.now()}`;
afterAll(async () => { await prisma.adminGrant.deleteMany({ where: { email: { startsWith: prefix } } }); await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); });
const intake = { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false };
const startDay = async (id: string, day: number) => { const plan = await getPlan(id, 'home'); const d = plan.days.find(x => x.day === day)!;
  return createTraining(id, 'free', { name: `Day ${day}`, location: 'home', program: { key: plan.program, day }, exercises: d.items.map(i => ({ exerciseId: i.id, sets: Math.min(8, i.sets * (i.perSide && i.unit === 'seconds' ? 2 : 1)), reps: i.target, restSeconds: Math.max(10, i.rest), targetKg: 0, timed: i.unit === 'seconds' })) }); };
const complete = async (sessionId: string) => prisma.workoutSession.update({ where: { id: sessionId }, data: { status: 'completed', endedAt: new Date() } });

test('non-admin: only the open day starts; after finishing, the next day waits for tomorrow; today can be redone', async () => {
  const id = `${prefix}-user`; await prisma.user.create({ data: { id, name: 'U', email: `${id}@example.test` } }); await saveIntake(id, intake);
  await expect(startDay(id, 3)).rejects.toMatchObject({ code: 'PLAN_DAY_NOT_OPEN' });
  const s1 = await startDay(id, 1); await complete(s1.id);
  await expect(startDay(id, 2)).rejects.toMatchObject({ code: 'PLAN_DAY_LOCKED' });
  const again = await startDay(id, 1); expect(again.id).toBeTruthy(); await complete(again.id);
  expect((await getPlan(id, 'home')).lockedToday).toBe(true);
});

test('admin: future days stay locked; current day still starts', async () => {
  const id = `${prefix}-admin`; const email = `${prefix}-admin@example.test`;
  await prisma.user.create({ data: { id, name: 'A', email } }); await saveIntake(id, intake); await prisma.adminGrant.create({ data: { email } });
  await expect(startDay(id, 3)).rejects.toMatchObject({ code: 'PLAN_DAY_NOT_OPEN' });
  const s1 = await startDay(id, 1); expect(s1.id).toBeTruthy(); await complete(s1.id);
  const s2 = await startDay(id, 2); expect(s2.id).toBeTruthy(); await complete(s2.id);
  expect((await getPlan(id, 'home')).current).toBe(3);
});

test('missed a day: calendar still opens both, but only the current day can start until it is done', async () => {
  const id = `${prefix}-missed`; await prisma.user.create({ data: { id, name: 'M', email: `${id}@example.test` } }); await saveIntake(id, intake);
  const s1 = await startDay(id, 1); await prisma.workoutSession.update({ where: { id: s1.id }, data: { status: 'completed', endedAt: new Date(Date.now() - 2 * 86400000) } });
  const plan = await getPlan(id, 'home');
  expect(plan.current).toBe(2);
  expect(plan.days.find(d => d.day === 2)?.open).toBe(true); expect(plan.days.find(d => d.day === 3)?.open).toBe(true);
  expect(plan.missed).toBe(1); expect(plan.lockedToday).toBe(false);
  await expect(startDay(id, 3)).rejects.toMatchObject({ code: 'PLAN_DAY_NOT_OPEN' });
  const s2 = await startDay(id, 2); expect(s2.id).toBeTruthy(); await complete(s2.id);
  const s3 = await startDay(id, 3); expect(s3.id).toBeTruthy(); await complete(s3.id);
});

import { tickUser } from '../src/server/notifications';
test('notifications: plan day ready, and a coach catch-up note after a missed day', async () => {
  const noon = new Date(); noon.setUTCHours(5, 30, 0, 0); // 12:00 Asia/Yangon
  const pref = { enabled: true, reminders: true, milestones: true, summaries: false, restMessages: true, reminderMinute: 0, quietStart: 0, quietEnd: 0 };
  const a = `${prefix}-notify-a`; await prisma.user.create({ data: { id: a, name: 'A', email: `${a}@example.test` } }); await saveIntake(a, intake);
  await prisma.notificationPreference.create({ data: { userId: a, ...pref } });
  await tickUser(a, noon);
  expect((await prisma.notificationJob.findMany({ where: { userId: a } })).map(j => j.type)).toContain('plan');
  const b = `${prefix}-notify-b`; await prisma.user.create({ data: { id: b, name: 'B', email: `${b}@example.test` } }); await saveIntake(b, intake);
  await prisma.notificationPreference.create({ data: { userId: b, ...pref } });
  const s1 = await startDay(b, 1); await prisma.workoutSession.update({ where: { id: s1.id }, data: { status: 'completed', endedAt: new Date(Date.now() - 2 * 86400000) } });
  await tickUser(b, noon);
  const jobs = await prisma.notificationJob.findMany({ where: { userId: b } });
  expect(jobs.map(j => j.type)).toContain('missed'); expect(jobs.map(j => j.type)).not.toContain('training');
});

import { ptSummary } from '../src/server/agent';
test('AI coach receives PT data: schedule, history, habits, open days', async () => {
  const id = `${prefix}-pt`; await prisma.user.create({ data: { id, name: 'P', email: `${id}@example.test` } }); await saveIntake(id, intake);
  const s1 = await startDay(id, 1); await prisma.workoutSession.update({ where: { id: s1.id }, data: { status: 'completed', endedAt: new Date(Date.now() - 2 * 86400000), completionPct: 90 } });
  const text = await ptSummary(id, await getPlan(id, 'home'), 'Asia/Yangon');
  expect(text).toContain('1 workouts'); expect(text).toContain('last workout 2 day(s) ago'); expect(text).toContain('average completion 90%');
  expect(text).toMatch(/open plan days now: 2, 3/); expect(text).toContain('personal trainer');
});
