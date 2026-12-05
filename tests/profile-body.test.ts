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
  await expect(saveProfileBody(a, { ...input, goalWeightKg: 40 })).rejects.toMatchObject({ code: 'GOAL_BMI_TOO_LOW' });
  await expect(saveProfileBody(prefix + 'missing', input)).rejects.toMatchObject({ code: 'COMPLETE_PROFILE_FIRST' });
});

test('water reminders have their own owner-scoped switch and default to the reminder switch', async () => {
  const c = prefix + 'c';
  await prisma.user.create({ data: { id: c, name: 'T', email: c + '@example.test' } });
  const base = { enabled: true, reminders: true, milestones: true, summaries: true, restMessages: true, reminderMinute: 0, quietStart: 0, quietEnd: 0 };
  expect((await notificationState(c)).preferences.water).toBe(true);
  await saveNotificationPreferences(c, { ...base, water: false });
  expect((await notificationState(c)).preferences.water).toBe(false);
  await saveNotificationPreferences(c, { ...base, reminders: false, water: true });
  expect((await notificationState(c)).preferences).toMatchObject({ reminders: false, water: true });
});
