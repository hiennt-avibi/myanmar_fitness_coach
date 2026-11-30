import { afterAll, beforeAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { previewQuickWorkout } from '../src/server/quick-workout';
import { getPlan } from '../src/server/plan';
import { createTraining } from '../src/server/training';
import { activatePackage, saveBillingSettings } from '../src/server/billing';
import { leaderboard, monthNow, prizeFor, savePrizeSettings } from '../src/server/prize';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const prefix = `prize-${Date.now()}`, a = `${prefix}-a`, b = `${prefix}-b`, c = `${prefix}-c`;
const intake = { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false };
const COSTS = { ai_coach: 1, ai_plan: 1, progress_review: 1, meal_photo: 1, food_parse: 1, sets_parse: 0, workout_pick: 0 };
let before: Record<string, unknown> | null = null; const premiumBefore: { id: string; tags: unknown }[] = [];
beforeAll(async () => {
  before = await prisma.billingSetting.findUnique({ where: { id: 'main' } }) as Record<string, unknown> | null;
  for (const [id, name] of [[a, 'Mya Thandar'], [b, 'Aung Ko'], [c, 'Free User']]) { await prisma.user.create({ data: { id, name, email: `${id}@example.test` } }); await saveIntake(id, intake); }
});
afterAll(async () => {
  if (before) await prisma.billingSetting.update({ where: { id: 'main' }, data: { freeMode: before.freeMode as boolean, premiumFeatures: before.premiumFeatures as never, creditCosts: before.creditCosts as never, prizeEnabled: before.prizeEnabled as boolean, prizeAmounts: before.prizeAmounts as never, xpRules: before.xpRules as never } });
  for (const e of premiumBefore) await prisma.exercise.update({ where: { id: e.id }, data: { tags: e.tags as never } });
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } });
});

test('monthly prize: only paid subscribers rank; XP = workouts (1/day) + water goal days + 7-day streaks + monthly bonus', async () => {
  const month = monthNow(), day = (n: number) => `${month}-${String(n).padStart(2, '0')}`;
  await activatePackage(a, 'pkg-month', `mytel:${prefix}-m`); await activatePackage(b, 'pkg-week', `mytel:${prefix}-w`);
  await activatePackage(c, 'pkg-month', `demo:${prefix}-c`); // demo purchase: never eligible for cash
  const credit = (userId: string, d: string) => prisma.workoutCredit.create({ data: { userId, sessionId: `${userId}-${d}`, day: d, timezone: 'Asia/Yangon' } });
  for (let n = 1; n <= 7; n++) await credit(a, day(n));
  await credit(b, day(1)); await credit(b, day(2)); await credit(c, day(1));
  await prisma.waterLog.create({ data: { userId: b, day: day(1), ml: 5000 } });
  const board = (await leaderboard(month)).filter(r => r.userId.startsWith(prefix));
  expect(board.map(r => r.userId)).toEqual([a, b]); // c only has a demo package
  expect(board[0]).toMatchObject({ xp: 7 * 50 + 100 + 200, workouts: 7, streaks: 1, monthlyBonus: true, publicName: 'Mya T.' });
  expect(board[1]).toMatchObject({ xp: 2 * 50 + 10, waterDays: 1, monthlyBonus: false });
  await savePrizeSettings({ enabled: false, amounts: [500000, 400000, 300000, 200000, 100000], currency: 'Ks', rules: { workout: 50, water: 10, streak7: 100, monthlyPackage: 200 } });
  expect(await prizeFor(a)).toEqual({ enabled: false });
  await savePrizeSettings({ enabled: true, amounts: [500000, 400000, 300000, 200000, 100000], currency: 'Ks', rules: { workout: 50, water: 10, streak7: 100, monthlyPackage: 200 } });
  const view = await prizeFor(c);
  expect(view).toMatchObject({ enabled: true, pool: 1500000, me: { eligible: false, rank: null } });
  expect(JSON.stringify(view)).not.toContain('@example.test'); // public names only
  await expect(savePrizeSettings({ enabled: true, amounts: [], currency: 'Ks', rules: { workout: 50, water: 10, streak7: 100, monthlyPackage: 200 } })).rejects.toThrow();
});

test('Premium moves: CMS-tagged moves leave plans and free workouts and cannot start without the full library', async () => {
  const plan = await getPlan(c, 'home');
  const ids = [...new Set(plan.days.flatMap(d => d.items.map(i => i.id)))].slice(0, 2);
  for (const id of ids) { const e = await prisma.exercise.findUniqueOrThrow({ where: { id } }); premiumBefore.push({ id, tags: e.tags }); await prisma.exercise.update({ where: { id }, data: { tags: [...(e.tags as string[]), 'premium'] } }); }
  await saveBillingSettings({ freeMode: false, gated: ['full_library'], costs: COSTS });
  const limited = await getPlan(c, 'home');
  expect(limited.days.flatMap(d => d.items.map(i => i.id)).some(id => ids.includes(id))).toBe(false);
  expect(limited.days.every(d => d.items.length > 0)).toBe(true); // still enough moves to train
  const quick = await previewQuickWorkout(c, { focus: 'all', minutes: 20, location: 'home' });
  expect(quick.items.some(i => ids.includes(i.id))).toBe(false);
  await expect(previewQuickWorkout(c, { focus: 'all', minutes: 20, location: 'home', exerciseId: ids[0] })).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED' });
  await expect(createTraining(c, 'free', { name: 'Try', location: 'home', exercises: [{ exerciseId: ids[0], sets: 2, reps: 30, restSeconds: 20, targetKg: 0, timed: true }] })).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED' });
  await saveBillingSettings({ freeMode: true, gated: ['full_library'], costs: COSTS }); // free mode: everything open
  await expect(previewQuickWorkout(c, { focus: 'all', minutes: 20, location: 'home', exerciseId: ids[0] })).resolves.toBeTruthy();
});
