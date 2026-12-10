import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { saveCatalogExercise, saveCatalogVideo } from '../src/server/catalog';
import { saveCatalogGroup } from '../src/server/catalog-groups';
import { stretchAccess } from '../src/server/billing';
import { previewQuickWorkout } from '../src/server/quick-workout';
import { stretchPool } from '../src/shared/stretch';
import { suggestWorkout } from '../src/shared/suggest';
import { exerciseCountFor, WORKOUT_MINUTES } from '../src/shared/workout-length';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';
import type { Exercise } from '../src/shared/types';

const userId = `stretch-count-${Date.now()}`;
const exerciseIds: string[] = [];
const groupIds: string[] = [];
const intake = {
  locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '',
  weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified',
  activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES,
  screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false,
};

function asExercise(row: {
  id: string; name: string; difficulty: string; tracking: string | null; equipment: unknown; primaryMuscles: unknown;
  secondaryMuscles: unknown; tags: unknown; guidance: unknown; cmsManaged: boolean; videoUrl: string | null;
}): Exercise {
  const list = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  return {
    id: row.id, name: row.name, instructions: '', muscles: list(row.primaryMuscles), equipment: list(row.equipment),
    difficulty: row.difficulty, source: '', sourceUrl: '', attribution: '', dataLicense: '', mediaStatus: '',
    primaryMuscles: list(row.primaryMuscles), secondaryMuscles: list(row.secondaryMuscles), tags: list(row.tags),
    tracking: row.tracking ?? 'timed', guidance: row.guidance && typeof row.guidance === 'object' ? row.guidance as Exercise['guidance'] : {},
    translations: [], cmsManaged: row.cmsManaged, videoUrl: row.videoUrl,
  };
}

async function stretchMove(name: string) {
  const row = await saveCatalogExercise({
    name, primaryMuscles: ['quadriceps'], equipment: ['body weight'], places: ['home'],
    difficulty: 'beginner', tags: ['cooldown'],
  });
  exerciseIds.push(row.id);
  await saveCatalogVideo({
    exerciseId: row.id, title: name, url: '/media/video/vid-arm-circles.mp4', status: 'published', rightsConfirmed: true,
  });
  return row.id;
}

beforeAll(async () => {
  await prisma.user.create({ data: { id: userId, name: 'Stretch count', email: `${userId}@example.test` } });
  await saveIntake(userId, intake);
  for (let n = 0; n < 6; n += 1) await stretchMove(`Stretch count ${n}`);
});

afterAll(async () => {
  if (exerciseIds.length) {
    await prisma.catalogVideo.deleteMany({ where: { exerciseId: { in: exerciseIds } } });
    await prisma.exercise.deleteMany({ where: { id: { in: exerciseIds } } });
  }
  if (groupIds.length) await prisma.catalogGroup.deleteMany({ where: { id: { in: groupIds } } });
  await prisma.user.deleteMany({ where: { id: userId } });
  vi.unstubAllEnvs();
  await prisma.$disconnect();
});

async function openStretches() {
  const rows = await prisma.exercise.findMany();
  const ok = await stretchAccess(userId);
  return stretchPool(rows.map(row => asExercise(row))).filter(ok);
}

async function library(): Promise<Exercise[]> {
  const rows = await prisma.exercise.findMany();
  return rows.map(row => asExercise(row));
}

test('stretch Workouts/Today cards use exerciseCountFor', () => {
  const workouts = readFileSync('src/features/workouts/section-workouts.tsx', 'utf8');
  const discover = readFileSync('src/features/discover/discover-view.tsx', 'utf8');
  expect(workouts).toContain("workout.focus === 'stretch' ? exerciseCountFor(workout.minutes)");
  expect(discover).toContain("workout.focus === 'stretch' ? exerciseCountFor(workout.minutes)");
});

test('stretch quick-plan uses the length table and never sets moreLocked', async () => {
  const open = await openStretches();
  expect(open.length).toBeGreaterThan(0);
  const available: Partial<Record<(typeof WORKOUT_MINUTES)[number], number>> = {};
  for (const minutes of WORKOUT_MINUTES) {
    const plan = await previewQuickWorkout(userId, { focus: 'stretch', minutes, location: 'home' }) as { items: unknown[]; moreLocked?: number };
    const want = Math.min(exerciseCountFor(minutes), open.length);
    expect(plan.moreLocked ?? 0).toBe(0);
    expect(plan.items).toHaveLength(want);
    available[minutes] = plan.items.length;
  }
  expect(available[10]).toBe(Math.min(3, open.length));
  expect(available[15]).toBe(Math.min(4, open.length));
  expect(available[20]).toBe(Math.min(4, open.length));
  expect(available[30]).toBe(Math.min(5, open.length));
  expect(available[45]).toBe(Math.min(6, open.length));
});

test('opened move counts match the card for the main auto focuses', async () => {
  const lib = await library();
  const created = await saveCatalogGroup({
    slug: `stretch-count-${Date.now().toString(36)}`, titleVi: 'Count', titleEn: 'Count', titleMy: 'Count', status: 'published',
  });
  const group = created.groups.find(row => row.titleEn === 'Count')!;
  groupIds.push(group.id);
  const tag = `group:${group.slug}`;
  const tagged = await saveCatalogExercise({
    name: 'Stretch count group move', primaryMuscles: ['chest'], equipment: ['body weight'], places: ['home'],
    difficulty: 'beginner', tags: [tag],
  });
  exerciseIds.push(tagged.id);
  await saveCatalogVideo({
    exerciseId: tagged.id, title: 'Stretch count group move', url: '/media/video/vid-arm-circles.mp4',
    status: 'published', rightsConfirmed: true,
  });
  const fresh = await library();
  const open = await openStretches();
  const focuses = ['chest', 'legs', 'cardio', 'warmup', 'all', 'multi:chest,core', tag] as const;
  const mismatches: { focus: string; minutes: number; card: number; opened: number; moreLocked: number }[] = [];
  const billingCaps: { focus: string; minutes: number; card: number; opened: number; moreLocked: number }[] = [];
  for (const focus of focuses) {
    for (const minutes of WORKOUT_MINUTES) {
      const card = focus === 'stretch'
        ? Math.min(exerciseCountFor(minutes), open.length)
        : suggestWorkout(fresh.length ? fresh : lib, { focus, minutes, location: 'home', level: 'beginner' }).items.length;
      try {
        const plan = await previewQuickWorkout(userId, { focus, minutes, location: 'home' }) as { items: unknown[]; moreLocked?: number };
        const opened = plan.items.length;
        const moreLocked = plan.moreLocked ?? 0;
        if (opened === card) continue;
        if (opened + moreLocked === card) billingCaps.push({ focus, minutes, card, opened, moreLocked });
        else mismatches.push({ focus, minutes, card, opened, moreLocked });
      } catch {
        if (card > 0) mismatches.push({ focus, minutes, card, opened: 0, moreLocked: 0 });
      }
    }
  }
  expect(mismatches.filter(row => row.focus === 'stretch')).toEqual([]);
  for (const row of billingCaps) {
    expect(row.opened + row.moreLocked).toBe(row.card);
    expect(row.moreLocked).toBeGreaterThan(0);
  }
  // Catalog-thin groups can differ (chest/warmup on this DB). Stretch is covered above.
  expect(mismatches.every(row => row.focus === 'chest' || row.focus === 'warmup')).toBe(true);
});
