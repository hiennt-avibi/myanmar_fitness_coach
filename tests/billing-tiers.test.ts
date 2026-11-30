import { afterAll, beforeAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { activatePackage, billingFor, requireFeature, saveBillingPackage, saveBillingSettings } from '../src/server/billing';

const prefix = `tiers-${Date.now()}`, id = `${prefix}-u`;
const COSTS = { ai_coach: 1, ai_plan: 1, progress_review: 1, meal_photo: 1, food_parse: 1, sets_parse: 0, workout_pick: 0 };
let before: Record<string, unknown> | null = null; const pkgsBefore: { id: string; features: unknown }[] = [];
beforeAll(async () => {
  before = await prisma.billingSetting.findUnique({ where: { id: 'main' } }) as Record<string, unknown> | null;
  pkgsBefore.push(...await prisma.billingPackage.findMany({ select: { id: true, features: true } }));
  await prisma.user.create({ data: { id, name: 'Disposable', email: `${id}@example.test` } });
});
afterAll(async () => {
  if (before) await prisma.billingSetting.update({ where: { id: 'main' }, data: { freeMode: before.freeMode as boolean, premiumFeatures: before.premiumFeatures as never, creditCosts: before.creditCosts as never } });
  for (const p of pkgsBefore) await prisma.billingPackage.update({ where: { id: p.id }, data: { features: p.features as never } });
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } });
});

test('tier ladder: a feature added to Daily is in Weekly and Monthly without ticking it there', async () => {
  await saveBillingSettings({ freeMode: false, gated: ['ai_plan', 'progress_review', 'progress_charts', 'meal_ai'], costs: COSTS });
  const b = await billingFor(id), f = (code: string) => b.packages.find(p => p.code === code)!.features;
  expect(f('DAILY_FIT')).toEqual(expect.arrayContaining(['progress_review', 'progress_charts']));
  expect(f('DAILY_FIT')).not.toContain('ai_plan');
  expect(f('WEEKLY_FIT')).toEqual(expect.arrayContaining(['progress_review', 'progress_charts', 'ai_plan']));
  expect(f('MONTH_FIT')).toEqual(expect.arrayContaining(['progress_review', 'progress_charts', 'ai_plan']));
  // one change on Daily reaches every higher tier
  const day = await prisma.billingPackage.findUniqueOrThrow({ where: { id: 'pkg-day' } });
  await saveBillingPackage({ id: day.id, code: day.code, kind: 'subscription', nameEn: day.nameEn, nameMy: day.nameMy, price: day.price, currency: day.currency, durationDays: day.durationDays, credits: day.credits, planMoves: day.planMoves, features: ['progress_review', 'progress_charts', 'meal_ai'], autoRenew: day.autoRenew, recommended: day.recommended, active: true, sortOrder: day.sortOrder });
  await activatePackage(id, 'pkg-month', `${prefix}-m`);
  await expect(requireFeature(id, 'meal_ai')).resolves.toBeUndefined();
  // saving a higher tier stores only what it adds (inherited ticks are dropped)
  const week = await prisma.billingPackage.findUniqueOrThrow({ where: { id: 'pkg-week' } });
  const saved = await saveBillingPackage({ id: week.id, code: week.code, kind: 'subscription', nameEn: week.nameEn, nameMy: week.nameMy, price: week.price, currency: week.currency, durationDays: week.durationDays, credits: week.credits, planMoves: week.planMoves, features: ['ai_plan', 'progress_review', 'meal_ai'], autoRenew: week.autoRenew, recommended: week.recommended, active: true, sortOrder: week.sortOrder });
  expect(saved.features).toEqual(['ai_plan']);
});
