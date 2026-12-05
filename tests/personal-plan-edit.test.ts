import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { getPlan, savePrefs } from '../src/server/plan';

// Personal tab "Edit plan": goal, level and workout length are saved for the signed-in owner only and change the plan.
const prefix = `personal-edit-${Date.now()}`;
afterAll(async () => { await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); await prisma.$disconnect(); });

test('goal, level and length save only for the owner, are validated and apply to the plan', async () => {
  const a = prefix + '-a', b = prefix + '-b';
  await prisma.user.createMany({ data: [a, b].map(id => ({ id, name: 'Synthetic', email: `${id}@example.test` })) });
  for (const userId of [a, b]) await prisma.fitnessProfile.create({ data: { userId, equipment: ['body weight'], onboarded: true, intakeVersion: 1, daysPerWeek: 3 } });
  await savePrefs(a, { goal: 'build_muscle', weightGoal: 'gain', experience: 'intermediate', sessionMinutes: 30 });
  const [pa, pb] = await Promise.all([a, b].map(userId => prisma.fitnessProfile.findUniqueOrThrow({ where: { userId } })));
  expect(pa).toMatchObject({ goal: 'build_muscle', weightGoal: 'gain', experience: 'intermediate', sessionMinutes: 30 });
  expect(pb).toMatchObject({ goal: 'general_fitness', experience: 'beginner', sessionMinutes: 20 });
  await expect(savePrefs(a, { goal: 'anything' })).rejects.toThrow();
  await expect(savePrefs(a, { experience: 'expert' })).rejects.toThrow();
  await expect(savePrefs(a, { sessionMinutes: 25 })).rejects.toThrow();
  await expect(savePrefs(a, { userId: b, goal: 'build_strength' })).rejects.toThrow();
  expect((await getPlan(a, 'home')).sessionMinutes).toBe(30);
});
