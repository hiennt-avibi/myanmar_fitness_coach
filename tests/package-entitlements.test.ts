import { afterAll, beforeAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { activatePackage, billingFor, planMovesFor, requireFeature, reserveCredits, saveBillingSettings, withCredits } from '../src/server/billing';
import { notificationState, saveNotificationPreferences } from '../src/server/notifications';
import { requireTrainingPlace } from '../src/server/training-modes';
import { createTraining } from '../src/server/training';

// Package benefits per the owner sheet (DEV-PKG-02, 05, 09..12, 14..16). Real Mytel payments are never called:
// purchases are simulated with activatePackage(ref) on disposable accounts and expiry by moving packageUntil.
const prefix = `entitle-${Date.now()}`, ids = { free: `${prefix}-free`, day: `${prefix}-day`, week: `${prefix}-week`, month: `${prefix}-month` };
const COSTS = { ai_coach: 1, ai_plan: 1, progress_review: 1, meal_photo: 1, food_parse: 1, sets_parse: 0, workout_pick: 0 };
const GATED = ['ai_plan', 'progress_review', 'progress_charts', 'gym', 'custom_workout', 'workout_options'] as const;
let before: Record<string, unknown> | null = null; const pkgsBefore: { id: string; features: unknown; planMoves: number; credits: number }[] = [];
const pref = (summaries: boolean) => ({ enabled: true, reminders: true, milestones: true, summaries, restMessages: true, reminderMinute: 1080, quietStart: 1260, quietEnd: 480 });
const free = { exercises: [{ exerciseId: 'nope', sets: 1, reps: 5, restSeconds: 30 }] };

beforeAll(async () => {
  before = await prisma.billingSetting.findUnique({ where: { id: 'main' } }) as Record<string, unknown> | null;
  pkgsBefore.push(...await prisma.billingPackage.findMany({ select: { id: true, features: true, planMoves: true, credits: true } }));
  for (const id of Object.values(ids)) await prisma.user.create({ data: { id, name: 'Disposable', email: `${id}@example.test` } });
  await saveBillingSettings({ gated: [...GATED], costs: COSTS });
  // sheet: Free has none of the gated benefits and a 4-move plan; Daily = Gym, Build, intensity, charts; Weekly adds AI plan + Weekly report
  await prisma.billingPackage.update({ where: { id: 'pkg-free' }, data: { features: ['ai_coach'], planMoves: 4 } });
  await prisma.billingPackage.update({ where: { id: 'pkg-day' }, data: { features: ['gym', 'custom_workout', 'workout_options', 'progress_charts'] } });
  await prisma.billingPackage.update({ where: { id: 'pkg-week' }, data: { features: ['ai_plan', 'progress_review'] } });
  await prisma.billingPackage.update({ where: { id: 'pkg-month' }, data: { features: [] } });
  await activatePackage(ids.day, 'pkg-day', `mytel:${prefix}-d`);
  await activatePackage(ids.week, 'pkg-week', `mytel:${prefix}-w`);
  await activatePackage(ids.month, 'pkg-month', `mytel:${prefix}-m`);
});
afterAll(async () => {
  if (before) await prisma.billingSetting.update({ where: { id: 'main' }, data: { freeMode: before.freeMode as boolean, premiumFeatures: before.premiumFeatures as never, creditCosts: before.creditCosts as never } });
  for (const p of pkgsBefore) await prisma.billingPackage.update({ where: { id: p.id }, data: { features: p.features as never, planMoves: p.planMoves, credits: p.credits } });
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } });
});

test('PKG-02/09/10/11: Free is refused Gym, Build a workout and Light/Hard on the server; paid tiers pass', async () => {
  await expect(requireTrainingPlace('gym', ids.free)).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED', details: { feature: 'gym' } });
  await expect(requireFeature(ids.free, 'workout_options')).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED' });
  await expect(createTraining(ids.free, 'free', { name: 'Routine 1', ...free, custom: true })).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED', details: { feature: 'custom_workout' } });
  for (const u of [ids.day, ids.week, ids.month]) {
    await expect(requireTrainingPlace('gym', u)).resolves.toBeUndefined();
    await expect(requireFeature(u, 'workout_options')).resolves.toBeUndefined();
    await expect(requireFeature(u, 'custom_workout')).resolves.toBeUndefined();
  }
  // a paid account passes the Build check (the made-up exercise id then fails later, proving the gate was passed)
  await expect(createTraining(ids.day, 'free', { name: 'Routine 1', ...free, custom: true })).rejects.not.toMatchObject({ details: { feature: 'custom_workout' } });
  // the client cannot dodge it by sending a plan/plan: the flag is optional but only literal true is accepted
  await expect(createTraining(ids.free, 'free', { name: 'Routine 1', ...free, custom: 'yes' })).rejects.toThrow();
});

test('PKG-02: Free plan is capped (4 moves/day); Daily and up are not', async () => {
  expect(await planMovesFor(ids.free)).toBe(4);
  expect(await planMovesFor(ids.day)).toBe(0);
});

test('PKG-15: the server refuses Weekly report for Free and Daily, allows Weekly and Monthly; not just a hidden switch', async () => {
  for (const u of [ids.free, ids.day]) {
    await expect(saveNotificationPreferences(u, pref(true))).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED', status: 403, details: { feature: 'progress_review' } });
    expect(await prisma.notificationPreference.findUnique({ where: { userId: u } })).toBeNull(); // nothing was stored
    expect((await notificationState(u)).weeklyReportLocked).toBe(true);
    await expect(saveNotificationPreferences(u, pref(false))).resolves.toMatchObject({ summaries: false }); // other switches still save
  }
  for (const u of [ids.week, ids.month]) { // Monthly inherits Weekly through the tier ladder
    await expect(saveNotificationPreferences(u, pref(true))).resolves.toMatchObject({ summaries: true });
    const s = await notificationState(u); expect(s.weeklyReportLocked).toBe(false); expect(s.preferences.summaries).toBe(true);
  }
});

test('PKG-15/16: when the package ends the Weekly report switches off and cannot be re-enabled', async () => {
  await prisma.creditWallet.update({ where: { userId: ids.week }, data: { packageUntil: new Date(Date.now() - 1000) } });
  expect((await notificationState(ids.week)).preferences.summaries).toBe(false); // stored ON, shown OFF
  await expect(saveNotificationPreferences(ids.week, pref(true))).resolves.toMatchObject({ summaries: false }); // stale ON is coerced, not an error
  await expect(saveNotificationPreferences(ids.week, pref(true))).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED' }); // now a real enable attempt
});

test('PKG-16: Daily 24 h, Weekly 7 days, Monthly 30 days; Free has no expiry; ended packages fall back to Free without renewing', async () => {
  const day = 86400000;
  for (const [u, days] of [[ids.day, 1], [ids.month, 30]] as const) {
    const w = await prisma.creditWallet.findUniqueOrThrow({ where: { userId: u } }), led = await prisma.creditLedger.findFirstOrThrow({ where: { userId: u, action: { startsWith: 'grant:' } } });
    expect(Math.abs(w.packageUntil!.getTime() - led.createdAt.getTime() - days * day)).toBeLessThan(5000);
  }
  const weekDays = (await prisma.billingPackage.findUniqueOrThrow({ where: { id: 'pkg-week' } })).durationDays; expect(weekDays).toBe(7);
  expect((await billingFor(ids.free)).packageUntil).toBeNull();
  await prisma.creditWallet.update({ where: { userId: ids.day }, data: { packageUntil: new Date(Date.now() - 1000) } });
  const grants = await prisma.creditLedger.count({ where: { userId: ids.day, delta: { gt: 0 } } });
  const b = await billingFor(ids.day);
  expect(b.packageId).toBeNull(); expect(b.credits.package).toBe(0); expect(b.locked).toEqual(expect.arrayContaining(['gym', 'custom_workout', 'workout_options']));
  await billingFor(ids.day); expect(await prisma.creditLedger.count({ where: { userId: ids.day, delta: { gt: 0 } } })).toBe(grants); // no automatic renewal
  await expect(requireTrainingPlace('gym', ids.day)).rejects.toMatchObject({ code: 'PREMIUM_REQUIRED' });
});

test('PKG-05: no credits -> 402 NO_CREDITS and no negative balance; a failed AI call returns its credit once', async () => {
  await prisma.creditWallet.upsert({ where: { userId: ids.free }, create: { userId: ids.free }, update: {} });
  const d = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' });
  await prisma.creditWallet.update({ where: { userId: ids.free }, data: { freeDay: d, freeUsed: 999, topupCredits: 0 } });
  await expect(reserveCredits(ids.free, 'ai_coach')).rejects.toMatchObject({ code: 'NO_CREDITS', status: 402 });
  expect((await billingFor(ids.free)).credits).toMatchObject({ total: 0 });
  await prisma.creditWallet.update({ where: { userId: ids.free }, data: { topupCredits: 2 } });
  await expect(withCredits(ids.free, 'ai_coach', async () => { throw new Error('AI down'); })).rejects.toThrow('AI down');
  expect((await billingFor(ids.free)).credits.topup).toBe(2); // unchanged after the failure
  expect(await prisma.creditLedger.count({ where: { userId: ids.free, action: 'refund:ai_coach' } })).toBe(1);
});
