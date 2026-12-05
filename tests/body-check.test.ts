import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { saveProfileBody } from '../src/server/profile-body';
import { bodyPlausible } from '../src/shared/body-check';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

// Owner report 2026-12-04: onboarding accepted any height/weight combination. Each value is range-limited; the pair must
// also be a plausible adult body (BMI 12-60), checked on the client and again on the server.
const screening = { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false };
const intake = { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening, healthClearance: false };
const id = `body-check-${Date.now()}`;
afterAll(async () => { await prisma.user.deleteMany({ where: { id } }); });

test('implausible height/weight pairs are rejected; normal ones pass', async () => {
  expect(bodyPlausible(120, 250)).toBe(false);
  expect(bodyPlausible(230, 30)).toBe(false);
  expect(bodyPlausible(165, 60)).toBe(true);
  await prisma.user.create({ data: { id, name: 'U', email: `${id}@example.test` } });
  await expect(saveIntake(id, { ...intake, heightCm: 120, weightKg: 250 })).rejects.toMatchObject({ code: 'BODY_IMPLAUSIBLE' });
  await saveIntake(id, intake);
  const body = { heightCm: 170, birthYear: 1996, weightKg: 70, goalWeightKg: null, screening, healthClearance: false, limitations: '' };
  await expect(saveProfileBody(id, { ...body, heightCm: 120, weightKg: 250 })).rejects.toMatchObject({ code: 'BODY_IMPLAUSIBLE' });
  await expect(saveProfileBody(id, { ...body, goalWeightKg: 250 })).rejects.toMatchObject({ code: 'BODY_IMPLAUSIBLE' });
  await expect(saveProfileBody(id, body)).resolves.toBeTruthy();
});
