import { afterAll, beforeAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { activatePackage, adjustWallet, billingFor, reserveCredits, withCredits, deleteBillingPackage, grantPackage, saveBillingSettings } from '../src/server/billing';

// Payment safety: retries, duplicate callbacks, double clicks, switching packages, support corrections.
const prefix = `paysafe-${Date.now()}`, id = `${prefix}-u`;
const COSTS = { ai_coach: 1, ai_plan: 1, progress_review: 1, meal_photo: 1, food_parse: 1, sets_parse: 0, workout_pick: 0 };
let before: Record<string, unknown> | null = null;
beforeAll(async () => {
  before = await prisma.billingSetting.findUnique({ where: { id: 'main' } }) as Record<string, unknown> | null;
  await prisma.user.create({ data: { id, name: 'Disposable', email: `${id}@example.test` } });
  await saveBillingSettings({ freeMode: false, gated: ['ai_plan', 'progress_review', 'progress_charts'], costs: COSTS });
});
afterAll(async () => {
  if (before) await prisma.billingSetting.update({ where: { id: 'main' }, data: { freeMode: before.freeMode as boolean, premiumFeatures: before.premiumFeatures as never, creditCosts: before.creditCosts as never } });
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } });
});

test('the same Mytel transaction is applied once: retries, simultaneous callbacks and a manual CMS record', async () => {
  const results = await Promise.all([1, 2, 3].map(() => activatePackage(id, 'pkg-topup-200', 'mytel:TX-1')));
  expect(results.filter(r => r.applied)).toHaveLength(1);
  expect((await billingFor(id)).credits.topup).toBe(200);
  await expect(grantPackage({ userId: id, packageId: 'pkg-topup-200', mytelTx: 'TX-1', reason: 'customer says not received', requestId: `${prefix}-r1` })).rejects.toMatchObject({ code: 'ALREADY_APPLIED' });
  await grantPackage({ userId: id, packageId: 'pkg-topup-200', reason: 'support bonus', requestId: `${prefix}-r2` });
  await expect(grantPackage({ userId: id, packageId: 'pkg-topup-200', reason: 'support bonus', requestId: `${prefix}-r2` })).rejects.toMatchObject({ code: 'ALREADY_APPLIED' }); // double click
  expect((await billingFor(id)).credits.topup).toBe(400);
  expect(await prisma.creditLedger.count({ where: { userId: id, ref: 'mytel:TX-1' } })).toBe(1);
});

test('switching packages never loses paid time or credits; the higher tier stays', async () => {
  await activatePackage(id, 'pkg-month', 'mytel:TX-M');
  const m = await prisma.creditWallet.findUniqueOrThrow({ where: { userId: id } });
  await activatePackage(id, 'pkg-day', 'mytel:TX-D'); // a cheaper package bought on top
  const w = await prisma.creditWallet.findUniqueOrThrow({ where: { userId: id } });
  expect(w.packageId).toBe('pkg-month'); expect(w.packageCredits).toBe(3500); expect(w.packageUntil!.getTime()).toBe(m.packageUntil!.getTime());
  await expect(deleteBillingPackage({ id: 'pkg-month', confirm: true })).rejects.toMatchObject({ code: 'PACKAGE_IN_USE' });
});

test('support corrections: add/remove credits and extend days with a reason; never below zero; all in the ledger', async () => {
  const w0 = await prisma.creditWallet.findUniqueOrThrow({ where: { userId: id } });
  await adjustWallet({ userId: id, credits: 50, days: 3, reason: 'outage 28/11 compensation' });
  const w1 = await prisma.creditWallet.findUniqueOrThrow({ where: { userId: id } });
  expect(w1.topupCredits).toBe(w0.topupCredits + 50); expect(w1.packageUntil!.getTime() - w0.packageUntil!.getTime()).toBe(3 * 86400000);
  const r = await adjustWallet({ userId: id, credits: -100000, days: 0, reason: 'refunded by Mytel' });
  expect(r.delta).toBe(-w1.topupCredits); expect((await billingFor(id)).credits.topup).toBe(0);
  await expect(adjustWallet({ userId: id, credits: 5, days: 0, reason: '' })).rejects.toThrow();
  await expect(adjustWallet({ userId: id, credits: 0, days: 0, reason: 'nothing' })).rejects.toMatchObject({ code: 'NOTHING_TO_CHANGE' });
  expect(await prisma.creditLedger.count({ where: { userId: id, note: { contains: 'outage' } } })).toBe(1);
});

test('simultaneous AI actions never push a wallet below zero', async () => {
  await prisma.creditWallet.update({ where: { userId: id }, data: { packageCredits: 1, topupCredits: 0, freeDay: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' }), freeUsed: 999 } });
  const runs = await Promise.allSettled([1, 2, 3, 4].map(() => reserveCredits(id, 'ai_coach')));
  expect(runs.filter(r => r.status === 'fulfilled')).toHaveLength(1); // 1 credit pays for exactly one AI action
  expect(runs.filter(r => r.status === 'rejected').every(r => (r as PromiseRejectedResult).reason.code === 'NO_CREDITS')).toBe(true);
  const w = await prisma.creditWallet.findUniqueOrThrow({ where: { userId: id } });
  expect(w.packageCredits).toBe(0); expect(w.topupCredits).toBe(0);
});

test('a failed AI action gives its credits back', async () => {
  await prisma.creditWallet.update({ where: { userId: id }, data: { topupCredits: 3 } });
  await expect(withCredits(id, 'ai_coach', async () => { throw new Error('gateway down'); })).rejects.toThrow('gateway down');
  expect((await prisma.creditWallet.findUniqueOrThrow({ where: { userId: id } })).topupCredits).toBe(3);
  expect(await withCredits(id, 'ai_coach', async () => 'answer')).toBe('answer');
  expect((await prisma.creditWallet.findUniqueOrThrow({ where: { userId: id } })).topupCredits).toBe(2);
  expect(await prisma.creditLedger.count({ where: { userId: id, action: 'refund:ai_coach' } })).toBe(1);
});
