import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { saveCatalogExercise, saveCatalogVideo } from '../src/server/catalog';
import { seedHomeSections } from '../src/server/home-section-seed';
import { listHomeSections } from '../src/server/home-sections';
import { saveHomeSection, saveHomeWorkout } from '../src/server/home-section-admin';
import {
  estimateSectionKcal, isIntenseExercise, isIntenseWorkout, sectionIntensity, workoutKcal,
} from '../src/shared/section-meta';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const IMAGE = '/images/banners/fullbody.webp';
const stamp = Date.now();
const user70 = `today-card-70-${stamp}`;
const user55 = `today-card-55-${stamp}`;
const exerciseIds: string[] = [];
const sectionIds: string[] = [];
const intake = (weightKg: number) => ({
  locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '',
  weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg, age: 30, sex: 'unspecified',
  activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES,
  screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false,
});

async function move(name: string, tags?: Array<'jumping' | 'cardio' | 'warmup' | 'cooldown'>) {
  const row = await saveCatalogExercise({
    name, primaryMuscles: ['chest'], equipment: ['body weight'], places: ['home'], ...(tags ? { tags } : {}),
  });
  exerciseIds.push(row.id);
  const video = await saveCatalogVideo({
    exerciseId: row.id, title: name, url: '/media/video/vid-arm-circles.mp4', status: 'published', rightsConfirmed: true,
  });
  return { exerciseId: row.id, catalogVideoId: video.id, name };
}

beforeAll(async () => {
  await seedHomeSections(prisma);
  await prisma.user.create({ data: { id: user70, name: 'Today card 70', email: `${user70}@example.test` } });
  await prisma.user.create({ data: { id: user55, name: 'Today card 55', email: `${user55}@example.test` } });
  await saveIntake(user70, intake(70));
  await saveIntake(user55, intake(55));
});

afterAll(async () => {
  if (sectionIds.length) await prisma.homeSection.deleteMany({ where: { id: { in: sectionIds } } });
  if (exerciseIds.length) {
    await prisma.catalogVideo.deleteMany({ where: { exerciseId: { in: exerciseIds } } });
    await prisma.exercise.deleteMany({ where: { id: { in: exerciseIds } } });
  }
  await prisma.user.deleteMany({ where: { id: { in: [user70, user55] } } });
  await prisma.$disconnect();
});

test('isIntenseExercise reads CMS jumping/cardio tags and CARDIO_IDS', () => {
  expect(isIntenseExercise({ tags: ['cardio'] })).toBe(true);
  expect(isIntenseExercise({ cardio: true })).toBe(true);
  expect(isIntenseExercise({ tags: ['jumping'] })).toBe(true);
  expect(isIntenseExercise({ jumping: true })).toBe(true);
  expect(isIntenseExercise({ id: 'vid-jumping-jacks' })).toBe(true);
  expect(isIntenseExercise({ tags: ['catalog:home'] })).toBe(false);
  expect(isIntenseExercise({ id: 'cms-plank', tags: ['group:nhay'] })).toBe(false);
});

test('a group is Intense when any published card has one jumping or cardio video', () => {
  const strength = { minutes: 20, mode: 'curated' as const, exercises: [{ tags: ['catalog:home'] }] };
  const withCardio = { minutes: 20, mode: 'curated' as const, exercises: [{ tags: ['catalog:home'] }, { tags: ['cardio'] }] };
  expect(isIntenseWorkout(strength)).toBe(false);
  expect(isIntenseWorkout(withCardio)).toBe(true);
  expect(sectionIntensity([strength])).toBe('moderate');
  expect(sectionIntensity([strength, withCardio])).toBe('intense');
  expect(isIntenseWorkout({ minutes: 20, mode: 'auto', focus: 'cardio' })).toBe(true);
  expect(isIntenseWorkout({ minutes: 20, mode: 'auto', focus: 'chest' })).toBe(false);
});

test('estimateSectionKcal uses MET, rounds to 5, averages, and returns null when empty', () => {
  const strength20 = { minutes: 20, mode: 'auto' as const, focus: 'chest' };
  const cardio20 = { minutes: 20, mode: 'auto' as const, focus: 'cardio' };
  const stretch20 = { minutes: 20, mode: 'auto' as const, focus: 'stretch' };
  expect(workoutKcal(strength20, 70)).toBe(115);
  expect(workoutKcal(cardio20, 70)).toBe(185);
  expect(workoutKcal(stretch20, 70)).toBe(60);
  expect(estimateSectionKcal({ workouts: [strength20], weightKg: 70 })).toBe(115);
  expect(estimateSectionKcal({ workouts: [cardio20], weightKg: 70 })).toBe(185);
  expect(estimateSectionKcal({ workouts: [strength20, cardio20], weightKg: 70 })).toBe(150);
  expect(estimateSectionKcal({ workouts: [strength20], weightKg: 55 })).toBe(90);
  expect(estimateSectionKcal({ workouts: [], weightKg: 70 })).toBeNull();
});

test('listHomeSections returns live kcal, seriesCount and intensity for the viewer', async () => {
  const strength = await move('TodayCard strength');
  const jumping = await move('TodayCard jump', ['jumping']);
  const saved = await saveHomeSection({
    titleEn: 'TodayCard probe', titleMy: 'ယနေ့ကတ်', muscles: ['chest'], showOnToday: true, showOnWorkouts: true,
    status: 'published', place: 'home',
  });
  const section = saved.sections.find(row => row.titleEn === 'TodayCard probe')!;
  sectionIds.push(section.id);
  const item = (row: { exerciseId: string; catalogVideoId: string }) => ({ exerciseId: row.exerciseId, catalogVideoId: row.catalogVideoId });
  const first = await saveHomeWorkout({
    sectionId: section.id, titleEn: 'TodayCard one', titleMy: 'တစ်', imageUrl: IMAGE, minutes: 20,
    mode: 'curated', status: 'published', items: [item(strength)],
  });
  const firstId = first.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'TodayCard one')!.id;
  await saveHomeWorkout({
    sectionId: section.id, titleEn: 'TodayCard draft', titleMy: 'မူကြမ်း', imageUrl: IMAGE, minutes: 20,
    mode: 'curated', status: 'draft', items: [item(jumping)],
  });

  const guest = (await listHomeSections(null, 'home')).find(row => row.id === section.id)!;
  const at70 = (await listHomeSections(user70, 'home')).find(row => row.id === section.id)!;
  const at55 = (await listHomeSections(user55, 'home')).find(row => row.id === section.id)!;
  expect(guest.seriesCount).toBe(1);
  expect(guest.intensity).toBe('moderate');
  expect(guest.kcal).toBe(115);
  expect(at70.kcal).toBe(115);
  expect(at55.kcal).toBe(90);
  expect(at55.kcal! / at70.kcal!).toBeCloseTo(55 / 70, 1);

  await saveHomeWorkout({
    sectionId: section.id, titleEn: 'TodayCard two', titleMy: 'နှစ်', imageUrl: IMAGE, minutes: 20,
    mode: 'curated', status: 'published', items: [item(jumping)],
  });
  const withJump = (await listHomeSections(user70, 'home')).find(row => row.id === section.id)!;
  expect(withJump.seriesCount).toBe(2);
  expect(withJump.intensity).toBe('intense');
  expect(withJump.kcal).toBe(150);

  await saveHomeWorkout({
    id: firstId, sectionId: section.id, titleEn: 'TodayCard one', titleMy: 'တစ်', imageUrl: IMAGE, minutes: 10,
    mode: 'curated', status: 'published', items: [item(strength)],
  });
  const shorter = (await listHomeSections(user70, 'home')).find(row => row.id === section.id)!;
  expect(shorter.kcal).toBe(125);

  await saveCatalogExercise({
    id: jumping.exerciseId, name: jumping.name, primaryMuscles: ['chest'], equipment: ['body weight'], places: ['home'], tags: [],
  });
  const cleared = (await listHomeSections(user70, 'home')).find(row => row.id === section.id)!;
  expect(cleared.intensity).toBe('moderate');
  expect(cleared.kcal).toBe(90);

  await saveCatalogExercise({
    id: jumping.exerciseId, name: jumping.name, primaryMuscles: ['chest'], equipment: ['body weight'], places: ['home'], tags: ['cardio'],
  });
  const flagged = (await listHomeSections(user70, 'home')).find(row => row.id === section.id)!;
  expect(flagged.intensity).toBe('intense');
  expect(flagged.kcal).toBe(125);
});

test('auto cardio groups are Intense without stored videos; Today cards keep the Premium lock', async () => {
  const saved = await saveHomeSection({
    titleEn: 'TodayCard cardio', titleMy: 'ကာဒီယို', muscles: ['cardio'], showOnToday: true, showOnWorkouts: true,
    status: 'published', place: 'home',
  });
  const section = saved.sections.find(row => row.titleEn === 'TodayCard cardio')!;
  sectionIds.push(section.id);
  await saveHomeWorkout({
    sectionId: section.id, titleEn: 'TodayCard auto', titleMy: 'အလိုအလျောက်', imageUrl: IMAGE, minutes: 20,
    mode: 'auto', status: 'published',
  });
  const card = (await listHomeSections(user70, 'home')).find(row => row.id === section.id)!;
  expect(card.intensity).toBe('intense');
  expect(card.kcal).toBe(185);
  expect(card.seriesCount).toBe(1);

  const home = readFileSync(new URL('../src/features/home/home-view.tsx', import.meta.url), 'utf8');
  expect(home).toContain('PremiumTag');
  expect(home).toContain('todayGroupLocked');
  expect(home).toContain('SectionWorkouts');
  expect(home).not.toContain('Clock');
  expect(home).toContain('FlameIcon');
  expect(home).toContain('ds.forYou');
  expect(home).toContain('todayCards.length');
  const css = readFileSync(new URL('../src/app/mf-v3.css', import.meta.url), 'utf8');
  expect(css).toContain('.mf-wk-copy{');
  expect(css).not.toMatch(/\.mf-wk-sub\{margin:-12px/);
});
