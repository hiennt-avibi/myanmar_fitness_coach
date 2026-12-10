import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveCatalogExercise, saveCatalogVideo } from '../src/server/catalog';
import { saveCatalogGroup } from '../src/server/catalog-groups';
import { previewHomeWorkout, saveHomeSection } from '../src/server/home-section-admin';
import { cmsLogin } from '../src/server/admin-auth';
import { GET as adminGet } from '../src/app/api/admin/[...path]/route';
import { workoutExerciseChipCount } from '../src/features/admin/workout-chip';
import { exerciseCountFor } from '../src/shared/workout-length';

const exerciseIds: string[] = [];
const sectionIds: string[] = [];
const groupIds: string[] = [];
const username = 'cms-card-ex';
const password = 'cms-card-ex-password';

async function move(name: string, extra: { status?: 'draft' | 'published'; rightsConfirmed?: boolean; tags?: string[] } = {}) {
  const row = await saveCatalogExercise({
    name, primaryMuscles: ['chest'], equipment: ['body weight'], places: ['home'],
    difficulty: 'beginner', ...(extra.tags ? { tags: extra.tags } : {}),
  });
  exerciseIds.push(row.id);
  const video = await saveCatalogVideo({
    exerciseId: row.id, title: name, url: '/media/video/vid-arm-circles.mp4',
    status: extra.status ?? 'published', rightsConfirmed: extra.rightsConfirmed ?? true,
  });
  return { exerciseId: row.id, catalogVideoId: video.id };
}

beforeAll(async () => {
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('ADMIN_USERNAME', username);
  vi.stubEnv('ADMIN_PASSWORD', password);
  vi.stubEnv('BETTER_AUTH_SECRET', 'card-exercises-secret-at-least-32-chars');
});

afterAll(async () => {
  if (sectionIds.length) await prisma.homeSection.deleteMany({ where: { id: { in: sectionIds } } });
  if (exerciseIds.length) {
    await prisma.catalogVideo.deleteMany({ where: { exerciseId: { in: exerciseIds } } });
    await prisma.exercise.deleteMany({ where: { id: { in: exerciseIds } } });
  }
  if (groupIds.length) await prisma.catalogGroup.deleteMany({ where: { id: { in: groupIds } } });
  vi.unstubAllEnvs();
  await prisma.$disconnect();
});

test('workout chips use saved items for curated and the length table for auto', () => {
  expect(workoutExerciseChipCount({ mode: 'curated', minutes: 10, items: [{}, {}] })).toBe(2);
  expect(workoutExerciseChipCount({ mode: 'curated', minutes: 10, items: [{}, {}, {}, {}] })).toBe(4);
  expect(workoutExerciseChipCount({ mode: 'auto', minutes: 10, items: [] })).toBe(3);
  expect(workoutExerciseChipCount({ mode: 'auto', minutes: 45, items: [] })).toBe(6);
  expect(readFileSync('src/features/admin/components-view.tsx', 'utf8')).not.toContain('Video (');
});

test('workout preview is admin-only, 404s a missing section, and follows the length table', async () => {
  const saved = await saveHomeSection({
    titleEn: 'Card preview', titleMy: 'ကြိုကြည့်', muscles: ['chest'], showOnToday: false, showOnWorkouts: true,
    status: 'published', place: 'home',
  });
  const section = saved.sections.find(row => row.titleEn === 'Card preview')!;
  sectionIds.push(section.id);
  const ready: { exerciseId: string; catalogVideoId: string }[] = [];
  for (let n = 0; n < 6; n += 1) ready.push(await move(`Card preview ${n}`));
  const blocked = await move('Card preview blocked');
  await prisma.catalogVideo.update({ where: { id: blocked.catalogVideoId }, data: { rightsConfirmed: false } });
  const draft = await move('Card preview draft', { status: 'draft', rightsConfirmed: false });

  const open = await adminGet(new Request(`http://localhost:3000/api/admin/sections/workout-preview?sectionId=${section.id}&minutes=10`), {
    params: Promise.resolve({ path: ['sections', 'workout-preview'] }),
  });
  expect(open.status).toBe(401);

  const cookie = cmsLogin({ username, password }, 'card-ex').split(';')[0];
  const missing = await adminGet(new Request('http://localhost:3000/api/admin/sections/workout-preview?sectionId=missing-section&minutes=10', { headers: { cookie } }), {
    params: Promise.resolve({ path: ['sections', 'workout-preview'] }),
  });
  expect(missing.status).toBe(404);

  const badMinutes = await adminGet(new Request(`http://localhost:3000/api/admin/sections/workout-preview?sectionId=${section.id}&minutes=25`, { headers: { cookie } }), {
    params: Promise.resolve({ path: ['sections', 'workout-preview'] }),
  });
  expect(badMinutes.status).toBe(400);

  const ten = await previewHomeWorkout({ sectionId: section.id, minutes: 10 });
  const fortyFive = await previewHomeWorkout({ sectionId: section.id, minutes: 45 });
  expect(ten.items).toHaveLength(exerciseCountFor(10));
  expect(fortyFive.items).toHaveLength(exerciseCountFor(45));
  expect(ten.short).toBe(false);
  expect(fortyFive.short).toBe(false);
  expect(ten.items.map(item => item.exerciseId)).not.toContain(blocked.exerciseId);
  expect(ten.items.map(item => item.exerciseId)).not.toContain(draft.exerciseId);
  expect(fortyFive.items.map(item => item.exerciseId)).not.toContain(blocked.exerciseId);

  const viaGet = await adminGet(new Request(`http://localhost:3000/api/admin/sections/workout-preview?sectionId=${section.id}&minutes=10`, { headers: { cookie } }), {
    params: Promise.resolve({ path: ['sections', 'workout-preview'] }),
  });
  expect(viaGet.status).toBe(200);
  const body = await viaGet.json() as { items: { exerciseId: string }[]; want: number };
  expect(body.items).toHaveLength(3);
  expect(body.want).toBe(3);
});

test('workout preview marks a short list when the group has too few ready videos', async () => {
  const created = await saveCatalogGroup({
    slug: `card-ex-${Date.now().toString(36)}`, titleVi: 'CardEx', titleEn: 'CardEx', titleMy: 'CardEx', status: 'published',
  });
  const group = created.groups.find(row => row.titleEn === 'CardEx')!;
  groupIds.push(group.id);
  const tag = `group:${group.slug}`;
  const saved = await saveHomeSection({
    titleEn: 'Card short', titleMy: 'နည်း', muscles: [tag], showOnToday: false, showOnWorkouts: true,
    status: 'published', place: 'home',
  });
  const section = saved.sections.find(row => row.titleEn === 'Card short')!;
  sectionIds.push(section.id);
  await move('Card short unique', { tags: [tag] });
  const preview = await previewHomeWorkout({ sectionId: section.id, minutes: 10 });
  expect(preview.items.length).toBeLessThan(exerciseCountFor(10));
  expect(preview.short).toBe(true);
  expect(preview.items.length).toBeGreaterThanOrEqual(1);
});
