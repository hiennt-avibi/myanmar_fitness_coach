import { afterAll, beforeAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { previewQuickWorkout } from '../src/server/quick-workout';
import { activatePackage, billingFor, reserveCredits, deleteBillingPackage, grantPackage, requireCredits, requireFeature, saveBillingPackage, saveBillingSettings } from '../src/server/billing';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const prefix = `billing-${Date.now()}`, id = `${prefix}-u`;
const intake = { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false };
let before: { freeMode: boolean; creditCosts: unknown; premiumFeatures: unknown } | null = null, freeBefore: { features: unknown; credits: number; planMoves: number } | null = null;
beforeAll(async () => {
  before = await prisma.billingSetting.findUnique({ where: { id: 'main' } });
  freeBefore = await prisma.billingPackage.findUnique({ where: { id: 'pkg-free' } });
  await prisma.user.create({ data: { id, name: 'Disposable', email: `${id}@example.test` } }); await saveIntake(id, intake);
});
afterAll(async () => {
  if (before) await prisma.billingSetting.update({ where: { id: 'main' }, data: { freeMode: before.freeMode, creditCosts: before.creditCosts as never, premiumFeatures: before.premiumFeatures as never } });
  if (freeBefore) await prisma.billingPackage.update({ where: { id: 'pkg-free' }, data: { features: freeBefore.features as never, credits: freeBefore.credits, planMoves: (freeBefore as { planMoves?: number }).planMoves ?? 0 } });
  await prisma.billingPackage.deleteMany({ where: { code: { startsWith: 'TEST_' } } });
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } });
});
const COSTS = { ai_coach: 1, ai_plan: 1, progress_review: 1, meal_photo: 1, food_parse: 1, sets_parse: 0, workout_pick: 0 };
const GATED = ['ai_plan', 'progress_review', 'progress_charts'] as const;
const off = (costs: Partial<typeof COSTS> = {}, gated: string[] = [...GATED]) => saveBillingSettings({ gated, costs: { ...COSTS, ...costs } });

test('proposal packages are seeded; there is no free mode (the old DB flag is ignored and cannot be saved)', async () => {
  await prisma.billingSetting.update({ where: { id: 'main' }, data: { freeMode: true } });
  await off();
  expect((await prisma.billingSetting.findUniqueOrThrow({ where: { id: 'main' } })).freeMode).toBe(false);
  await prisma.billingSetting.update({ where: { id: 'main' }, data: { freeMode: true } }); // a stale row still does not open anything
  const b = await billingFor(id);
  expect('freeMode' in b).toBe(false); expect(b.locked).toEqual([...GATED]);
  await expect(saveBillingSettings({ freeMode: true, gated: [], costs: COSTS })).rejects.toThrow();
  const byCode = Object.fromEntries(b.packages.map(p => [p.code, p]));
  expect(byCode.DAILY_FIT).toMatchObject({ kind: 'subscription', price: 179, durationDays: 1, credits: 100 });
  expect(byCode.WEEKLY_FIT).toMatchObject({ price: 1200, durationDays: 7, credits: 700, recommended: true });
  expect(byCode.MONTH_FIT).toMatchObject({ price: 5399, durationDays: 30, credits: 3400 });
  expect(byCode.TOPUP_200).toMatchObject({ kind: 'topup', price: 349, credits: 200 });
  expect(byCode.TOPUP_2000).toMatchObject({ price: 3049, credits: 2000 });
  expect(b.packages.find(p => p.kind === 'free')).toMatchObject({ credits: 20 });
  expect(b.packages.some(p => ['FIT_QUARTERLY', 'FIT_YEARLY'].includes(p.code))).toBe(false);
  await expect(requireCredits(id, 'ai_coach')).resolves.toBeUndefined(); // free daily credits cover it
});

test('credits: 20 free a day, then package, then top-up; out of credits is refused; one grant per transaction', async () => {
  await off();
  expect((await billingFor(id)).credits).toMatchObject({ free: 20, freeDaily: 20, total: 20 });
  for (let i = 0; i < 20; i++) await reserveCredits(id, 'ai_coach');
  expect((await billingFor(id)).credits.total).toBe(0);
  await expect(requireCredits(id, 'ai_coach')).rejects.toMatchObject({ code: 'NO_CREDITS' });
  await activatePackage(id, 'pkg-topup-200', `${prefix}-t1`);
  expect(await activatePackage(id, 'pkg-topup-200', `${prefix}-t1`)).toEqual({ applied: false });
  await activatePackage(id, 'pkg-day', `${prefix}-d1`);
  let b = await billingFor(id);
  expect(b.packageId).toBe('pkg-day'); expect(b.credits).toMatchObject({ package: 100, topup: 200, total: 300 });
  await off({ ai_coach: 3 });
  await reserveCredits(id, 'ai_coach');
  b = await billingFor(id); expect(b.credits).toMatchObject({ package: 97, topup: 200 });
  await prisma.creditWallet.update({ where: { userId: id }, data: { packageUntil: new Date(Date.now() - 1000) } });
  b = await billingFor(id); expect(b.packageId).toBe(null); expect(b.credits).toMatchObject({ package: 0, topup: 200, total: 200 });
  await reserveCredits(id, 'ai_coach'); expect((await billingFor(id)).credits.topup).toBe(197);
  expect(await prisma.creditLedger.count({ where: { userId: id } })).toBeGreaterThan(20);
});

test('features follow the package; renewing the same package extends days and adds credits', async () => {
  await prisma.billingPackage.update({ where: { id: 'pkg-free' }, data: { features: ['ai_coach'] } });
  await off();
  await expect(requireFeature(id, 'workout_groups')).resolves.toBeUndefined(); // not limited by package: open to everyone
  await off({}, [...GATED, 'workout_groups']);
  await expect(requireFeature(id, 'workout_groups')).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED' });
  await expect(previewQuickWorkout(id, { focus: 'legs', minutes: 20, location: 'home' })).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED' });
  await expect(previewQuickWorkout(id, { focus: 'all', minutes: 20, location: 'home' })).resolves.toBeTruthy();
  await expect(requireCredits(id, 'ai_plan')).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED' });
  await activatePackage(id, 'pkg-week', `${prefix}-w1`);
  const w1 = await prisma.creditWallet.findUniqueOrThrow({ where: { userId: id } });
  expect((await billingFor(id)).locked).not.toContain('ai_plan'); // Weekly adds AI plan; Free here lacks workout_groups, so it stays locked
  await activatePackage(id, 'pkg-week', `${prefix}-w2`);
  const w2 = await prisma.creditWallet.findUniqueOrThrow({ where: { userId: id } });
  expect(w2.packageCredits).toBe(1400); expect(w2.packageUntil!.getTime() - w1.packageUntil!.getTime()).toBe(7 * 86400000);
  await grantPackage({ userId: id, packageId: 'pkg-day', reason: 'test switch', requestId: `${prefix}-req1` });
  expect(await billingFor(id)).toMatchObject({ packageId: 'pkg-week', credits: { package: 1500 } }); // switching to a lower tier keeps Weekly and carries credits
});

test('plan level: Free keeps a basic plan (first N moves); a paid package gets the full plan', async () => {
  const { getPlan } = await import('../src/server/plan');
  await prisma.creditWallet.deleteMany({ where: { userId: id } });
  await off(); await prisma.billingPackage.update({ where: { id: 'pkg-free' }, data: { planMoves: 0 } }); // 0 = full plan
  const full = await getPlan(id, 'home');
  const longest = Math.max(...full.days.map(d => d.items.length));
  expect(full.planMoves).toBe(null);
  await off();
  await prisma.billingPackage.update({ where: { id: 'pkg-free' }, data: { planMoves: 2 } });
  const basic = await getPlan(id, 'home');
  expect(basic.planMoves).toBe(2);
  expect(Math.max(...basic.days.filter(d => !d.done).map(d => d.items.length))).toBe(Math.min(2, longest));
  expect(basic.days[0].items.map(i => i.id)).toEqual(full.days[0].items.slice(0, 2).map(i => i.id));
  await activatePackage(id, 'pkg-day', `${prefix}-plan1`);
  const paid = await getPlan(id, 'home');
  expect(paid.planMoves).toBe(null); expect(Math.max(...paid.days.map(d => d.items.length))).toBe(longest);
});

test('every AI action cost is a CMS setting: 0 is free, meal AI follows its feature, gated features list in the view', async () => {
  await prisma.creditWallet.deleteMany({ where: { userId: id } });
  await off({ meal_photo: 5, sets_parse: 0 });
  expect((await billingFor(id)).gated).toEqual(['ai_plan', 'progress_review', 'progress_charts']);
  await reserveCredits(id, 'meal_photo'); expect((await billingFor(id)).credits.free).toBe(15);
  await reserveCredits(id, 'sets_parse'); expect((await billingFor(id)).credits.free).toBe(15);
  await off({}, [...GATED, 'meal_ai']);
  await expect(requireCredits(id, 'food_parse')).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED' });
  await expect(requireCredits(id, 'sets_parse')).resolves.toBeUndefined();
});

test('CMS packages: credits and features per package, unique code, kinds validated, Free cannot be deleted', async () => {
  const pkg = { code: 'test_pkg', kind: 'subscription' as const, nameEn: 'Test', nameMy: 'စမ်း', price: 2500, currency: 'Ks', durationDays: 14, credits: 900, planMoves: 0, sortOrder: 0, features: ['ai_coach' as const, 'ai_plan' as const], autoRenew: false, recommended: false, active: true };
  const a = await saveBillingPackage(pkg);
  expect(a).toMatchObject({ code: 'TEST_PKG', credits: 900, features: ['ai_plan'] }); // ai_coach is inherited from Free, so not stored
  const edited = await saveBillingPackage({ ...pkg, id: a.id, code: 'TEST_PKG', price: 3000, credits: 1000, features: ['ai_coach'] });
  expect(edited).toMatchObject({ price: 3000, credits: 1000, features: [] });
  expect((await billingFor(id)).packages.find(p => p.code === 'TEST_PKG')).toMatchObject({ price: 3000, credits: 1000, features: ['ai_coach'] }); // shown with inherited features
  await expect(saveBillingPackage({ ...pkg, code: 'TEST_PKG' })).rejects.toMatchObject({ code: 'CODE_TAKEN' });
  await expect(saveBillingPackage({ ...pkg, code: 'TEST_ZERO', price: 0 })).rejects.toMatchObject({ code: 'SUBSCRIPTION_NEEDS_PRICE_AND_DAYS' });
  await expect(saveBillingPackage({ ...pkg, code: 'TEST_TOP0', kind: 'topup', credits: 0 })).rejects.toMatchObject({ code: 'TOPUP_NEEDS_PRICE_AND_CREDITS' });
  const top = await saveBillingPackage({ ...pkg, code: 'TEST_TOP', kind: 'topup' });
  expect(top).toMatchObject({ durationDays: 0, autoRenew: false, features: [] });
  await expect(saveBillingPackage({ ...pkg, code: 'TEST_FREE2', kind: 'free' })).rejects.toMatchObject({ code: 'ONE_FREE_PACKAGE' });
  await expect(deleteBillingPackage({ id: 'pkg-free', confirm: true })).rejects.toMatchObject({ code: 'FREE_REQUIRED' });
  await expect(deleteBillingPackage({ id: a.id })).rejects.toThrow();
  await deleteBillingPackage({ id: a.id, confirm: true }); await deleteBillingPackage({ id: top.id, confirm: true });
  await expect(saveBillingSettings({ gated: [], costs: { ...COSTS, ai_coach: -1 } })).rejects.toThrow();
});

// Owner 2026-12-04: full_workout limited in the CMS -> a Free user gets 3 moves (refitted to the chosen length) + a locked count;
// with the feature open (not limited) the full set comes back. Coach one-tap actions are validated, never saved by the tool.
test('free workout: 3 moves + See more when full_workout is limited; coach actions only show buttons', async () => {
  const s = await prisma.billingSetting.findUnique({ where: { id: 'main' } });
  await prisma.billingSetting.update({ where: { id: 'main' }, data: { premiumFeatures: ['full_workout'] } });
  try {
    const locked = await previewQuickWorkout(id, { focus: 'all', minutes: 15, location: 'home' }) as { items: unknown[]; seconds: number; moreLocked?: number };
    expect(locked.items).toHaveLength(3); expect(locked.moreLocked ?? 0).toBeGreaterThan(0); expect(Math.abs(locked.seconds - 900)).toBeLessThanOrEqual(90);
    await prisma.billingSetting.update({ where: { id: 'main' }, data: { premiumFeatures: [] } });
    const open = await previewQuickWorkout(id, { focus: 'all', minutes: 15, location: 'home' }) as { items: unknown[]; moreLocked?: number };
    expect(open.items.length).toBeGreaterThan(3); expect(open.moreLocked ?? 0).toBe(0);
  } finally { await prisma.billingSetting.update({ where: { id: 'main' }, data: { premiumFeatures: (s?.premiumFeatures ?? []) as never } }); }
  const { executeTool, type: _t } = { ...(await import('../src/server/agent')), type: 0 }; void _t;
  const actions: import('../src/server/agent').CoachAction[] = [];
  await executeTool(id, 'suggest_session_length', { minutes: 30 }, actions);
  await expect(executeTool(id, 'suggest_plan_swap', { fromExerciseId: 'not-real', toExerciseId: 'vid-sumo-squat', location: 'home' }, actions)).rejects.toBeTruthy();
  expect(actions).toEqual([{ kind: 'minutes', minutes: 30 }]);
  expect((await prisma.fitnessProfile.findUnique({ where: { userId: id } }))?.sessionMinutes).toBe(20); // nothing saved until the user taps
});
