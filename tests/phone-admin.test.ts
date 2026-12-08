import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { demoPhoneEmail, isPhoneAdmin } from '../src/server/demo-phone';
import { isAdminUser, grantAdmin, revokeAdmin } from '../src/server/admin-auth';
import { provisionPhoneAdminTrial } from '../src/server/phone-admin-trial';
import { billingFor, planAccess, planMovesFor, requireCredits, reserveCredits, refundCredits } from '../src/server/billing';
import { FEATURES } from '../src/shared/billing';
import { gameSummary } from '../src/server/gamification';
import { saveIntake } from '../src/server/intake';
import { getPlan } from '../src/server/plan';
import { createTraining } from '../src/server/training';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const prefix = `phone-admin-${Date.now()}`, admin = prefix + '-admin', normal = prefix + '-normal';
const phone = '0989403965';
beforeAll(async () => {
  vi.stubEnv('DEMO_PHONE_LOGIN', '1');
  vi.stubEnv('DEMO_PHONE_ADMIN', '1');
  await prisma.user.create({ data: { id: admin, name: `Demo ${phone}`, email: demoPhoneEmail(phone) } });
  await prisma.user.create({ data: { id: normal, name: 'Regular', email: normal + '@example.test' } });
});
afterAll(async () => {
  await prisma.adminGrant.deleteMany({ where: { email: demoPhoneEmail('0977654321') } });
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } });
  vi.unstubAllEnvs();
});

test('only designated authenticated demo identities are admins; disabling demo removes built-in access', async () => {
  expect(isPhoneAdmin(demoPhoneEmail('0963948901'))).toBe(true);
  expect(await isAdminUser(admin)).toBe(true);
  expect(await isAdminUser(normal)).toBe(false);
  expect(isPhoneAdmin(phone)).toBe(false);
  vi.stubEnv('DEMO_PHONE_LOGIN', '0'); expect(await isAdminUser(admin)).toBe(false); vi.stubEnv('DEMO_PHONE_LOGIN', '1');
  await grantAdmin({ email: '+84 977 654 321' });
  expect(await prisma.adminGrant.findUnique({ where: { email: demoPhoneEmail('0977654321') } })).not.toBeNull();
  await revokeAdmin({ email: '0977654321' });
});

test('DEMO_PHONE_ADMIN off leaves the demo phone a normal user; on restores admin access', async () => {
  const nodeEnv = process.env.NODE_ENV;
  try {
    vi.stubEnv('DEMO_PHONE_LOGIN', '1');
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('DEMO_PHONE_ADMIN', '');
    expect(isPhoneAdmin(demoPhoneEmail(phone))).toBe(false);
    expect(isPhoneAdmin(demoPhoneEmail('0963948901'))).toBe(false);
    vi.stubEnv('DEMO_PHONE_ADMIN', '0');
    expect(await isAdminUser(admin)).toBe(false);
    const grants = await prisma.creditLedger.count({ where: { userId: admin, action: 'admin_trial' } });
    expect(await provisionPhoneAdminTrial(admin)).toBe(false);
    expect(await prisma.creditLedger.count({ where: { userId: admin, action: 'admin_trial' } })).toBe(grants);
    expect((await billingFor(admin)).credits.topup).toBe(0);
    expect((await billingFor(admin)).features).toEqual((await billingFor(normal)).features);
    expect((await billingFor(admin)).locked).toEqual((await billingFor(normal)).locked);
    expect((await planAccess(admin)).allowed({ tags: ['premium'] })).toBe((await planAccess(normal)).allowed({ tags: ['premium'] }));
    expect(await planMovesFor(admin)).toBe(await planMovesFor(normal));
    expect((await gameSummary(admin)).adminPreview).toBe(false);
    vi.stubEnv('DEMO_PHONE_ADMIN', 'true');
    expect(isPhoneAdmin(demoPhoneEmail('0963948901'))).toBe(true);
    expect(await isAdminUser(admin)).toBe(true);
    expect((await billingFor(admin)).locked).toEqual([]);
    expect((await billingFor(admin)).features).toEqual([...FEATURES]);
    expect((await planAccess(admin)).allowed({ tags: ['premium'] })).toBe(true);
    expect((await gameSummary(admin)).adminPreview).toBe(true);
    vi.stubEnv('DEMO_PHONE_ADMIN', '1');
    expect(isPhoneAdmin(demoPhoneEmail(phone))).toBe(true);
  } finally {
    vi.stubEnv('NODE_ENV', nodeEnv ?? 'test');
    vi.stubEnv('DEMO_PHONE_LOGIN', '1');
    vi.stubEnv('DEMO_PHONE_ADMIN', '1');
  }
});

test('all package features and exercise limits open for admins, trial credit granted once and still spent', async () => {
  expect(await provisionPhoneAdminTrial(admin)).toBe(true);
  expect(await provisionPhoneAdminTrial(admin)).toBe(false);
  expect(await provisionPhoneAdminTrial(normal)).toBe(false);
  expect((await billingFor(admin)).features).toEqual([...FEATURES]);
  expect((await billingFor(admin)).locked).toEqual([]);
  expect((await billingFor(admin)).stretchOpen).toBeNull();
  expect(await planMovesFor(admin)).toBe(0);
  expect((await planAccess(admin)).allowed({ tags: ['premium'] })).toBe(true);
  const before = (await billingFor(admin)).credits.total;
  const cost = (await billingFor(admin)).costs.ai_coach;
  const hold = await reserveCredits(admin, 'ai_coach');
  expect((await billingFor(admin)).credits.total).toBe(before - cost);
  await refundCredits(hold);
  const wallet = await prisma.creditWallet.findUniqueOrThrow({ where: { userId: admin } });
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' });
  const once = await prisma.billingSetting.findUnique({ where: { id: 'main' } });
  await prisma.creditWallet.update({ where: { userId: admin }, data: { topupCredits: 0, packageCredits: 0, freeUsed: 1000000, freeDay: once?.freeOnce ? 'once' : today } });
  try { await expect(requireCredits(admin, 'ai_coach')).rejects.toMatchObject({ code: 'NO_CREDITS' }); }
  finally { await prisma.creditWallet.update({ where: { userId: admin }, data: { topupCredits: wallet.topupCredits, packageCredits: wallet.packageCredits, freeUsed: wallet.freeUsed, freeDay: wallet.freeDay } }); }
  expect(await prisma.creditLedger.count({ where: { userId: admin, action: 'admin_trial' } })).toBe(1);
  const game = await gameSummary(admin);
  expect(game.adminPreview).toBe(true);
  expect(game.streak.current).toBe(0);
  expect(game.achievements).toHaveLength(0);
  expect((await gameSummary(normal)).adminPreview).toBe(false);
});

test('admin finishes all planned days on one real day and advances exactly one week, regular user stays locked', async () => {
  const intake = { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false };
  await saveIntake(admin, intake); await saveIntake(normal, intake);
  const first = await getPlan(admin, 'home');
  expect(first.days.every(day => day.open)).toBe(true);
  for (const day of first.days) {
    const s = await createTraining(admin, 'free', { name: `Test day ${day.day}`, location: 'home', program: { key: first.program, day: day.day }, exercises: day.items.map(i => ({ exerciseId: i.id, sets: Math.min(8, i.sets * (i.perSide && i.unit === 'seconds' ? 2 : 1)), reps: i.target, restSeconds: Math.max(10, i.rest), targetKg: 0, timed: i.unit === 'seconds' })) });
    // Completion fixture: production completion validation is covered by functional-workout/gamification suites.
    await prisma.workoutSession.update({ where: { id: s.id }, data: { status: 'completed', endedAt: new Date(), completionPct: 100 } });
  }
  const next = await getPlan(admin, 'home');
  expect(next.week).toBe(first.week + 1);
  expect(next.days.every(day => day.open)).toBe(true);
  expect((await getPlan(admin, 'home')).week).toBe(next.week);
  expect((await getPlan(normal, 'home')).days.filter(day => day.open)).toHaveLength(1);
});
