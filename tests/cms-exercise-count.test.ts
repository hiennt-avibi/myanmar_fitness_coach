import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { saveCatalogExercise, saveCatalogVideo } from '../src/server/catalog';
import { seedHomeSections } from '../src/server/home-section-seed';
import { saveHomeSection, saveHomeWorkout } from '../src/server/home-section-admin';
import { previewQuickWorkout } from '../src/server/quick-workout';
import { suggestWorkout } from '../src/shared/suggest';
import { FIT_SLACK, secondsFor } from '../src/shared/plan';
import { exerciseCountFor, workoutMinutesSchema, WORKOUT_MINUTES } from '../src/shared/workout-length';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';
import type { Exercise } from '../src/shared/types';

const IMAGE = '/images/banners/fullbody.webp';
const userId = `excount-${Date.now()}`;
const exerciseIds: string[] = [];
const sectionIds: string[] = [];
const intake = {
  locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '',
  weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified',
  activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES,
  screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false,
};

function fakeMove(id: string, muscle: string): Exercise {
  return {
    id, name: id, instructions: '', muscles: [muscle], equipment: ['body weight'], difficulty: 'beginner',
    source: '', sourceUrl: '', attribution: '', dataLicense: '', mediaStatus: '', primaryMuscles: [muscle],
    tags: ['catalog:home'], tracking: 'timed', videoUrl: `/media/video/${id}.mp4`, translations: [], cmsManaged: true,
    guidance: { home: [{ en: 'x', my: null }] },
  };
}

async function move(name: string) {
  const row = await saveCatalogExercise({ name, primaryMuscles: ['chest'], equipment: ['body weight'], places: ['home'] });
  exerciseIds.push(row.id);
  const video = await saveCatalogVideo({
    exerciseId: row.id, title: name, url: '/media/video/vid-arm-circles.mp4', status: 'published', rightsConfirmed: true,
  });
  return { exerciseId: row.id, catalogVideoId: video.id };
}

beforeAll(async () => {
  await seedHomeSections(prisma);
  await prisma.user.create({ data: { id: userId, name: 'Exercise count', email: `${userId}@example.test` } });
  await saveIntake(userId, intake);
});

afterAll(async () => {
  if (sectionIds.length) await prisma.homeSection.deleteMany({ where: { id: { in: sectionIds } } });
  if (exerciseIds.length) {
    await prisma.catalogVideo.deleteMany({ where: { exerciseId: { in: exerciseIds } } });
    await prisma.exercise.deleteMany({ where: { id: { in: exerciseIds } } });
  }
  await prisma.user.deleteMany({ where: { id: userId } });
  vi.unstubAllEnvs();
  await prisma.$disconnect();
});

test('exerciseCountFor matches the five fixed lengths and nearest fallback', () => {
  expect(WORKOUT_MINUTES).toEqual([10, 15, 20, 30, 45]);
  expect(exerciseCountFor(10)).toBe(3);
  expect(exerciseCountFor(15)).toBe(4);
  expect(exerciseCountFor(20)).toBe(4);
  expect(exerciseCountFor(30)).toBe(5);
  expect(exerciseCountFor(45)).toBe(6);
  expect(exerciseCountFor(12)).toBe(3);
  expect(exerciseCountFor(25)).toBe(4);
  expect(exerciseCountFor(40)).toBe(6);
});

test('suggestWorkout returns 3/4/4/5/6 moves when the library is large enough', () => {
  const muscles = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'chest', 'back'];
  const library = muscles.map((muscle, n) => fakeMove(`count-move-${n}`, muscle));
  expect(suggestWorkout(library, { focus: 'all', minutes: 10, location: 'home', level: 'beginner' }).items).toHaveLength(3);
  expect(suggestWorkout(library, { focus: 'all', minutes: 15, location: 'home', level: 'beginner' }).items).toHaveLength(4);
  expect(suggestWorkout(library, { focus: 'all', minutes: 20, location: 'home', level: 'beginner' }).items).toHaveLength(4);
  expect(suggestWorkout(library, { focus: 'all', minutes: 30, location: 'home', level: 'beginner' }).items).toHaveLength(5);
  expect(suggestWorkout(library, { focus: 'all', minutes: 45, location: 'home', level: 'beginner' }).items).toHaveLength(6);
  expect(suggestWorkout(library.slice(0, 2), { focus: 'all', minutes: 45, location: 'home', level: 'beginner' }).items.length).toBeLessThanOrEqual(2);
});

test('workout minutes schema accepts 45 and rejects 25', () => {
  expect(workoutMinutesSchema.parse(45)).toBe(45);
  expect(() => workoutMinutesSchema.parse(25)).toThrow();
  expect(() => workoutMinutesSchema.parse(5)).toThrow();
});

test('workoutSave refuses too many curated videos and accepts the cap', async () => {
  const saved = await saveHomeSection({
    titleEn: 'Count probe', titleMy: 'အရေအတွက်', muscles: ['all'], showOnToday: false, showOnWorkouts: true,
    status: 'published', place: 'home',
  });
  const section = saved.sections.find(row => row.titleEn === 'Count probe')!;
  sectionIds.push(section.id);
  const ready: { exerciseId: string; catalogVideoId: string }[] = [];
  for (let n = 0; n < 7; n += 1) ready.push(await move(`Count video ${n}`));
  const base = {
    sectionId: section.id, titleEn: 'Count curated', titleMy: 'ရွေး', imageUrl: IMAGE, mode: 'curated' as const, status: 'draft' as const,
  };
  await expect(saveHomeWorkout({ ...base, minutes: 10, items: ready.slice(0, 4) })).rejects.toMatchObject({ code: 'WORKOUT_TOO_MANY_ITEMS', status: 400 });
  const ten = await saveHomeWorkout({ ...base, minutes: 10, items: ready.slice(0, 3) });
  expect(ten.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'Count curated')!.items).toHaveLength(3);
  const fortyFive = await saveHomeWorkout({
    ...base, id: ten.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'Count curated')!.id,
    minutes: 45, status: 'published', items: ready.slice(0, 6),
  });
  const workout = fortyFive.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'Count curated')!;
  expect(workout.items).toHaveLength(6);
  await expect(saveHomeWorkout({ ...base, id: workout.id, minutes: 45, items: ready })).rejects.toMatchObject({ code: 'WORKOUT_TOO_MANY_ITEMS', status: 400 });
  const plan = await previewQuickWorkout(userId, { focus: 'all', minutes: 45, location: 'home', workoutId: workout.id });
  expect(plan.items).toHaveLength(6);
  expect(plan.items.map(item => item.id)).toEqual(ready.slice(0, 6).map(item => item.exerciseId));
  expect(secondsFor(plan.items)).toBeGreaterThanOrEqual(45 * 60 - FIT_SLACK);
  expect(secondsFor(plan.items)).toBeLessThanOrEqual(45 * 60 + FIT_SLACK);
});

test('quick-plan auto 45 minutes returns six moves when the library is enough', async () => {
  const plan = await previewQuickWorkout(userId, { focus: 'all', minutes: 45, location: 'home' });
  const locked = 'moreLocked' in plan ? Number(plan.moreLocked ?? 0) : 0;
  expect(plan.items.length + locked).toBe(6);
  if (locked) expect(plan.items).toHaveLength(3);
  else expect(plan.items).toHaveLength(6);
});
