import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveProfileBody } from '../src/server/profile-body';
import { notificationState, saveNotificationPreferences } from '../src/server/notifications';
const prefix = `pbody-${Date.now()}`;
const none = { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false };
afterAll(async () => { await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); await prisma.$disconnect(); });

test('Profile & body saves only for the owner, appends weight only when changed, and validates input', async () => {
  const a = prefix + 'a', b = prefix + 'b';
  for (const id of [a, b]) await prisma.user.create({ data: { id, name: 'T', email: id + '@example.test', profile: { create: { equipment: ['body weight'], onboarded: true, sex: id === a ? 'male' : 'female' } } } });
  await prisma.bodyMeasurement.create({ data: { userId: a, weightKg: 70 } });
  const input = { heightCm: 175, birthYear: 1996, weightKg: 70, goalWeightKg: 66, screening: { ...none, dizziness: true, pregnancy: true }, healthClearance: true, limitations: 'Left knee' };
  const saved = await saveProfileBody(a, input);
  expect(saved).toMatchObject({ heightCm: 175, birthYear: 1996, goalWeightKg: 66, healthClearance: true, limitations: 'Left knee', measured: false });
  expect((saved.screening as Record<string, boolean>).pregnancy).toBe(false); // hidden for male profiles
  expect(await prisma.bodyMeasurement.count({ where: { userId: a } })).toBe(1);
  await saveProfileBody(a, { ...input, weightKg: 69.4, screening: none }); // no risk -> clearance cleared
  expect(await prisma.bodyMeasurement.count({ where: { userId: a } })).toBe(2);
  expect((await prisma.fitnessProfile.findUnique({ where: { userId: a } }))?.healthClearance).toBe(false);
  // the other account is untouched
  expect(await prisma.fitnessProfile.findUnique({ where: { userId: b }, select: { heightCm: true, limitations: true } })).toEqual({ heightCm: null, limitations: '' });
  await expect(saveProfileBody(a, { ...input, userId: b })).rejects.toThrow();
  await expect(saveProfileBody(a, { ...input, heightCm: 50 })).rejects.toThrow();
  // PO 2026-12-10: minimum height is 110 cm; a ticked risk needs the clearance switch (DEV-ME-02, DEV-ME-03)
  await expect(saveProfileBody(a, { ...input, heightCm: 109 })).rejects.toThrow();
  expect(await saveProfileBody(a, { ...input, heightCm: 110, goalWeightKg: 50 })).toMatchObject({ heightCm: 110 });
  await expect(saveProfileBody(a, { ...input, healthClearance: false })).rejects.toMatchObject({ code: 'CLEARANCE_REQUIRED' });
  await expect(saveProfileBody(a, { ...input, screening: { ...none, chestPain: true, dizziness: true }, healthClearance: false })).rejects.toMatchObject({ code: 'CLEARANCE_REQUIRED' });
  expect(await saveProfileBody(a, { ...input, screening: none, healthClearance: false })).toMatchObject({ healthClearance: false });
  await expect(saveProfileBody(a, { ...input, goalWeightKg: 40 })).rejects.toMatchObject({ code: 'GOAL_BMI_TOO_LOW' });
  await expect(saveProfileBody(prefix + 'missing', input)).rejects.toMatchObject({ code: 'COMPLETE_PROFILE_FIRST' });
});

test('water reminders have their own owner-scoped switch and default to the reminder switch', async () => {
  const c = prefix + 'c';
  await prisma.user.create({ data: { id: c, name: 'T', email: c + '@example.test' } });
  const base = { enabled: true, reminders: true, milestones: true, summaries: false, restMessages: true, reminderMinute: 0, quietStart: 0, quietEnd: 0 };
  expect((await notificationState(c)).preferences.water).toBe(true);
  await saveNotificationPreferences(c, { ...base, water: false });
  expect((await notificationState(c)).preferences.water).toBe(false);
  await saveNotificationPreferences(c, { ...base, reminders: false, water: true });
  expect((await notificationState(c)).preferences).toMatchObject({ reminders: false, water: true });
});

import { profileBodyInput } from '../src/server/profile-body';
import { HEIGHT_CM, WEIGHT_KG, BIRTH_YEAR_MIN, birthYearMax } from '../src/shared/body-limits';
test('one body range (PO): height 110-190, weight 30-200, birth year 1940..(year-18); picker defaults stay inside', () => {
  const ok = { heightCm: 165, birthYear: 1996, weightKg: 65, goalWeightKg: 60, screening: none, healthClearance: false, limitations: '' };
  expect(profileBodyInput.safeParse(ok).success).toBe(true);
  for (const patch of [{ heightCm: 109 }, { heightCm: 191 }, { weightKg: 29 }, { weightKg: 201 }, { goalWeightKg: 201 }, { birthYear: BIRTH_YEAR_MIN - 1 }, { birthYear: birthYearMax() + 1 }])
    expect(profileBodyInput.safeParse({ ...ok, ...patch }).success).toBe(false);
  for (const patch of [{ heightCm: 110 }, { heightCm: 190 }, { weightKg: 30 }, { weightKg: 200 }, { birthYear: 1940 }, { birthYear: birthYearMax() }])
    expect(profileBodyInput.safeParse({ ...ok, ...patch }).success).toBe(true);
  expect(165).toBeGreaterThanOrEqual(HEIGHT_CM.min); expect(165).toBeLessThanOrEqual(HEIGHT_CM.max);
  expect(65).toBeGreaterThanOrEqual(WEIGHT_KG.min); expect(65).toBeLessThanOrEqual(WEIGHT_KG.max);
  expect(1996).toBeLessThanOrEqual(birthYearMax()); expect(1996).toBeGreaterThanOrEqual(BIRTH_YEAR_MIN);
});
