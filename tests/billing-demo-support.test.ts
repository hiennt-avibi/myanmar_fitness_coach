import { afterAll, beforeAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { ApiError } from '../src/server/validation';
import { billingFor, demoPurchase, saveBillingSettings, walletAdmin } from '../src/server/billing';
import { logRouteError } from '../src/server/support-log';

const prefix = `demo-${Date.now()}`, id = `${prefix}-u`;
const COSTS = { ai_coach: 1, ai_plan: 1, progress_review: 1, meal_photo: 1, food_parse: 1, sets_parse: 0, workout_pick: 0 };
let before: Record<string, unknown> | null = null;
beforeAll(async () => {
  before = await prisma.billingSetting.findUnique({ where: { id: 'main' } }) as Record<string, unknown> | null;
  await prisma.user.create({ data: { id, name: 'Demo Buyer', email: `${id}@example.test` } });
});
afterAll(async () => {
  if (before) await prisma.billingSetting.update({ where: { id: 'main' }, data: { freeMode: before.freeMode as boolean, demoPurchase: before.demoPurchase as boolean, premiumFeatures: before.premiumFeatures as never, creditCosts: before.creditCosts as never } });
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } });
});

test('demo purchase (CMS switch) activates the package at once, once per request, and can be turned off', async () => {
  await saveBillingSettings({ freeMode: false, demoPurchase: true, gated: ['ai_plan', 'progress_review', 'progress_charts'], costs: COSTS });
  expect((await billingFor(id)).locked).toContain('ai_plan');
  const r = await demoPurchase(id, { packageId: 'pkg-week', requestId: `${prefix}-req-1` });
  expect(r.applied).toBe(true); expect(r.billing.packageId).toBe('pkg-week'); expect(r.billing.locked).not.toContain('ai_plan');
  expect((await demoPurchase(id, { packageId: 'pkg-week', requestId: `${prefix}-req-1` })).applied).toBe(false); // double tap / retry
  expect((await billingFor(id)).credits.package).toBe(700);
  await saveBillingSettings({ freeMode: false, demoPurchase: false, gated: ['ai_plan'], costs: COSTS });
  await expect(demoPurchase(id, { packageId: 'pkg-week', requestId: `${prefix}-req-2` })).rejects.toMatchObject({ code: 'DEMO_PURCHASE_OFF' });
});

test('the CMS profile shows id, purchases (marked demo) and the support trail; validation noise is not logged', async () => {
  await logRouteError(id, 'coach/chat', new ApiError(402, 'NO_CREDITS', { action: 'ai_coach' }));
  await logRouteError(id, 'energy/photo', new ApiError(503, 'LLM_NOT_CONFIGURED'));
  await logRouteError(id, 'plan', new Error('boom'));
  await logRouteError(id, 'water', new ApiError(400, 'INVALID_INPUT'));
  const p = await walletAdmin(id);
  expect(p.user).toMatchObject({ id, email: `${id}@example.test`, name: 'Demo Buyer' });
  expect(p.purchases).toHaveLength(1); expect(p.purchases[0].ref).toMatch(/^demo:/);
  expect(p.logs.map(l => `${l.kind}:${l.code}`).sort()).toEqual(['ai:LLM_NOT_CONFIGURED', 'billing:NO_CREDITS', 'error:REQUEST_FAILED', 'purchase:DEMO_PURCHASE']);
});
