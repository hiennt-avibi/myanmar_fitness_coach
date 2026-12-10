import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { saveCatalogExercise, saveCatalogVideo } from '../src/server/catalog';
import { seedHomeSections } from '../src/server/home-section-seed';
import { listHomeSections } from '../src/server/home-sections';
import { saveHomeSection, saveHomeWorkout } from '../src/server/home-section-admin';
import { previewQuickWorkout } from '../src/server/quick-workout';
import { workoutFocusFromMuscles } from '../src/server/section-muscles';
import { sanitizeWorkoutMuscles, sectionMuscleTicks, showWorkoutMusclePicker } from '../src/shared/section-muscle-keys';
import { cmsLogin } from '../src/server/admin-auth';
import { GET as adminGet, POST as adminPost } from '../src/app/api/admin/[...path]/route';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const IMAGE = '/images/banners/fullbody.webp';
const userId = `wk-muscles-${Date.now()}`;
const username = 'cms-wk-muscles';
const password = 'cms-wk-muscles-password';
const exerciseIds: string[] = [];
const sectionIds: string[] = [];
const intake = {
  locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '',
  weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified',
  activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES,
  screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false,
};

const baseSection = {
  titleEn: 'Muscle probe', titleMy: 'ကြွက်သား', showOnToday: false, showOnWorkouts: true, status: 'published' as const, place: 'home' as const,
};

async function video(name: string) {
  const row = await saveCatalogExercise({ name, primaryMuscles: ['chest'], equipment: ['body weight'], places: ['home'] });
  exerciseIds.push(row.id);
  const clip = await saveCatalogVideo({
    exerciseId: row.id, title: name, url: '/media/video/vid-arm-circles.mp4', status: 'published', rightsConfirmed: true,
  });
  return { exerciseId: row.id, catalogVideoId: clip.id };
}

beforeAll(async () => {
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('ADMIN_USERNAME', username);
  vi.stubEnv('ADMIN_PASSWORD', password);
  vi.stubEnv('BETTER_AUTH_SECRET', 'wk-muscles-secret-at-least-32-characters');
  await seedHomeSections(prisma);
  await prisma.user.create({ data: { id: userId, name: 'Workout muscles', email: `${userId}@example.test` } });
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

test('existing workouts default to an empty muscles list after the migration', async () => {
  const row = await prisma.homeWorkout.findFirst({ where: { id: { startsWith: 'hw-' } } });
  expect(row).toBeTruthy();
  expect(Array.isArray(row?.muscles) ? row.muscles : []).toEqual([]);
});

test('sectionMuscleTicks limits a muscle parent and opens all seven for a special type', () => {
  expect(sectionMuscleTicks(['chest', 'shoulders', 'core'])).toEqual(['chest', 'shoulders', 'core']);
  expect(sectionMuscleTicks(['legs'])).toEqual(['legs', 'glutes']);
  expect(sectionMuscleTicks(['glutes'])).toEqual(['legs', 'glutes']);
  expect(sectionMuscleTicks(['all'])).toEqual(['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core']);
  expect(sectionMuscleTicks(['stretch'])).toHaveLength(7);
  expect(sectionMuscleTicks(['group:yoga'])).toHaveLength(7);
  expect(sanitizeWorkoutMuscles(['chest', 'core'], ['chest', 'back', 'core'])).toEqual(['chest', 'core']);
});

test('the Sửa bài muscle picker hides when the parent already has one muscle', () => {
  expect(showWorkoutMusclePicker(['chest'])).toBe(false);
  expect(showWorkoutMusclePicker(['legs'])).toBe(false);
  expect(showWorkoutMusclePicker(['glutes'])).toBe(false);
  expect(showWorkoutMusclePicker(['chest', 'shoulders'])).toBe(true);
  expect(showWorkoutMusclePicker(['legs', 'glutes'])).toBe(true);
  expect(showWorkoutMusclePicker(['all'])).toBe(true);
  expect(showWorkoutMusclePicker(['stretch'])).toBe(true);
  expect(showWorkoutMusclePicker(['group:yoga'])).toBe(true);
});

test('workoutFocusFromMuscles uses workout ticks only for auto cards', () => {
  expect(workoutFocusFromMuscles('auto', 'upperCore', ['chest', 'shoulders', 'core'], ['chest'])).toBe('chest');
  expect(workoutFocusFromMuscles('auto', 'upperCore', ['chest', 'shoulders', 'core'], ['chest', 'shoulders', 'core'])).toBe('upperCore');
  expect(workoutFocusFromMuscles('auto', 'upperCore', ['chest', 'shoulders', 'core'], [])).toBe('upperCore');
  expect(workoutFocusFromMuscles('curated', 'upperCore', ['chest', 'shoulders', 'core'], ['chest'])).toBe('upperCore');
  expect(workoutFocusFromMuscles('auto', 'all', ['all'], ['chest', 'back'])).toBe('multi:chest,back');
});

test('saveHomeWorkout accepts up to three parent keys and rejects invalid lists', async () => {
  const created = await saveHomeSection({ ...baseSection, titleEn: 'Muscle parent', muscles: ['chest', 'shoulders', 'core'] });
  const section = created.sections.find(row => row.titleEn === 'Muscle parent')!;
  sectionIds.push(section.id);
  const auto = {
    sectionId: section.id, titleEn: 'Muscle auto', titleMy: 'အလို', imageUrl: IMAGE, minutes: 10 as const,
    mode: 'auto' as const, status: 'published' as const,
  };
  const saved = await saveHomeWorkout({ ...auto, muscles: ['chest'] });
  const workout = saved.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'Muscle auto')!;
  expect(workout.muscles).toEqual(['chest']);

  const two = await saveHomeWorkout({ ...auto, id: workout.id, muscles: ['chest', 'core'] });
  expect(two.sections.find(row => row.id === section.id)!.workouts.find(row => row.id === workout.id)!.muscles).toEqual(['chest', 'core']);

  await expect(saveHomeWorkout({ ...auto, id: workout.id, muscles: ['chest', 'chest'] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(saveHomeWorkout({ ...auto, id: workout.id, muscles: ['nope'] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(saveHomeWorkout({ ...auto, id: workout.id, muscles: ['back'] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(saveHomeWorkout({ ...auto, id: workout.id, muscles: ['chest', 'shoulders', 'core', 'arms'] })).rejects.toThrow();

  const item = await video('Muscle curated');
  const curated = await saveHomeWorkout({
    sectionId: section.id, titleEn: 'Muscle curated', titleMy: 'ရွေး', imageUrl: IMAGE, minutes: 10, mode: 'curated',
    status: 'published', muscles: ['chest'], items: [item],
  });
  expect(curated.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'Muscle curated')!.muscles).toEqual([]);
});

test('a special parent allows any of the seven muscle keys, including legs/glutes aliases', async () => {
  const all = await saveHomeSection({ ...baseSection, titleEn: 'Muscle all', muscles: ['all'] });
  const section = all.sections.find(row => row.titleEn === 'Muscle all')!;
  sectionIds.push(section.id);
  const auto = {
    sectionId: section.id, titleEn: 'Muscle full', titleMy: 'ပြည့်', imageUrl: IMAGE, minutes: 10 as const,
    mode: 'auto' as const, status: 'published' as const,
  };
  const saved = await saveHomeWorkout({ ...auto, muscles: ['chest', 'back', 'legs'] });
  expect(saved.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'Muscle full')!.muscles).toEqual(['chest', 'back', 'legs']);

  const legs = await saveHomeSection({ ...baseSection, titleEn: 'Muscle legs', muscles: ['legs'] });
  const legsSection = legs.sections.find(row => row.titleEn === 'Muscle legs')!;
  sectionIds.push(legsSection.id);
  const glutes = await saveHomeWorkout({
    sectionId: legsSection.id, titleEn: 'Muscle glutes', titleMy: 'တင်ပါး', imageUrl: IMAGE, minutes: 10, mode: 'auto',
    status: 'published', muscles: ['glutes'],
  });
  expect(glutes.sections.find(row => row.id === legsSection.id)!.workouts.find(row => row.titleEn === 'Muscle glutes')!.muscles).toEqual(['glutes']);
});

test('listHomeSections and quick-plan use workout muscles for auto focus, not for Premium gating', async () => {
  const created = await saveHomeSection({ ...baseSection, titleEn: 'Muscle focus', muscles: ['chest', 'shoulders', 'core'] });
  const section = created.sections.find(row => row.titleEn === 'Muscle focus')!;
  sectionIds.push(section.id);
  const stored = await saveHomeWorkout({
    sectionId: section.id, titleEn: 'Muscle chest card', titleMy: 'ရင်ဘတ်', imageUrl: IMAGE, minutes: 10, mode: 'auto',
    status: 'published', muscles: ['chest'],
  });
  const workout = stored.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'Muscle chest card')!;
  const empty = await saveHomeWorkout({
    sectionId: section.id, titleEn: 'Muscle parent card', titleMy: 'အုပ်စု', imageUrl: IMAGE, minutes: 10, mode: 'auto',
    status: 'published',
  });
  const parentCard = empty.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'Muscle parent card')!;
  const cards = await listHomeSections(userId, 'home');
  const card = cards.find(row => row.id === section.id);
  expect(card?.focus).toBe('upperCore');
  expect(card?.workouts.find(row => row.id === workout.id)?.focus).toBe('chest');
  expect(card?.workouts.find(row => row.id === parentCard.id)?.focus).toBe('upperCore');
  const plan = await previewQuickWorkout(userId, { focus: 'upperCore', minutes: 10, location: 'home', workoutId: workout.id });
  expect(plan.items.length).toBeGreaterThan(0);
});

test('saving a narrower parent group drops invalid workout muscle ticks', async () => {
  const created = await saveHomeSection({ ...baseSection, titleEn: 'Muscle prune', muscles: ['chest', 'shoulders', 'core'] });
  const section = created.sections.find(row => row.titleEn === 'Muscle prune')!;
  sectionIds.push(section.id);
  const stored = await saveHomeWorkout({
    sectionId: section.id, titleEn: 'Muscle prune card', titleMy: 'ဖြတ်', imageUrl: IMAGE, minutes: 10, mode: 'auto',
    status: 'published', muscles: ['chest', 'core'],
  });
  const workout = stored.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'Muscle prune card')!;
  const narrowed = await saveHomeSection({
    ...baseSection, id: section.id, titleEn: 'Muscle prune', muscles: ['chest'],
  });
  expect(narrowed.sections.find(row => row.id === section.id)!.workouts.find(row => row.id === workout.id)!.muscles).toEqual(['chest']);
});

test('workout muscle routes stay behind the CMS session and the form ticks max three', async () => {
  const form = readFileSync('src/features/admin/workout-form.tsx', 'utf8');
  expect(form).toContain('Nhóm cơ của bài');
  expect(form).toContain('Tối đa 3 nhóm cơ');
  expect(form).toMatch(/<\/fieldset>\s*<p className="ds-support">\{tr\("Không chọn = theo nhóm cơ của nhóm bài"\)\}<\/p>/);
  expect(form).toContain('showWorkoutMusclePicker');
  expect(form).not.toContain('Chưa chọn nhóm cơ');
  expect(form).toContain('Tất cả nhóm');
  expect(form).not.toContain('Tất cả nhóm cơ');
  expect(readFileSync('src/features/admin/components-view.tsx', 'utf8')).toContain('hc-wk-muscles');
  const open = await adminGet(new Request('http://localhost:3000/api/admin/sections?place=home'), {
    params: Promise.resolve({ path: ['sections'] }),
  });
  expect(open.status).toBe(401);
  const denied = await adminPost(new Request('http://localhost:3000/api/admin/workouts/save', {
    method: 'POST', headers: { origin: 'http://localhost:3000' }, body: '{}',
  }), { params: Promise.resolve({ path: ['workouts', 'save'] }) });
  expect(denied.status).toBe(401);
  const cookie = cmsLogin({ username, password }, 'wk-muscles').split(';')[0];
  const allowed = await adminGet(new Request('http://localhost:3000/api/admin/sections?place=home', { headers: { cookie } }), {
    params: Promise.resolve({ path: ['sections'] }),
  });
  expect(allowed.status).toBe(200);
});
