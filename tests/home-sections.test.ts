import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { archiveCatalogVideo, deleteCatalogVideo, saveCatalogExercise, saveCatalogVideo } from '../src/server/catalog';
import { seedHomeCollections } from '../src/server/home-collection-seed';
import { seedHomeSections } from '../src/server/home-section-seed';
import { listHomeSections, pickTodayWorkout } from '../src/server/home-sections';
import { deleteHomeSection, saveHomeSection, saveHomeWorkout } from '../src/server/home-section-admin';
import { previewQuickWorkout } from '../src/server/quick-workout';
import { cmsLogin } from '../src/server/admin-auth';
import { GET as adminGet, POST as adminPost } from '../src/app/api/admin/[...path]/route';
import { GET as trainingGet } from '../src/app/api/training/[...path]/route';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const MUSCLES = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'];
const IMAGE = '/images/banners/fullbody.webp';
const userId = `sections-${Date.now()}`;
const exerciseIds: string[] = [];
const sectionIds: string[] = [];
let probeId = '';
let curatedId = '';
const intake = {
  locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '',
  weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified',
  activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES,
  screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false,
};

async function exercise(name: string) {
  const row = await saveCatalogExercise({ name, primaryMuscles: ['chest'], equipment: ['body weight'], places: ['home'] });
  exerciseIds.push(row.id);
  return row;
}
const clip = (exerciseId: string, extra: Record<string, unknown> = {}) => ({ exerciseId, title: nameOf(exerciseId), url: '/media/video/vid-arm-circles.mp4', status: 'published' as const, rightsConfirmed: true, ...extra });
function nameOf(exerciseId: string) { return `Round4 ${exerciseId.slice(-6)}`; }

beforeAll(async () => {
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('ADMIN_USERNAME', 'cms-round4');
  vi.stubEnv('ADMIN_PASSWORD', 'cms-round4-password');
  vi.stubEnv('BETTER_AUTH_SECRET', 'round4-secret-at-least-32-characters');
  await seedHomeSections(prisma);
  await prisma.user.create({ data: { id: userId, name: 'Section probe', email: `${userId}@example.test` } });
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

test('seeding old cards is idempotent, unique, and keeps Today images and order', async () => {
  await seedHomeCollections(prisma);
  const stretch = await prisma.homeCollection.findUniqueOrThrow({ where: { id: 'hc-home-stretch' } });
  await prisma.homeSection.delete({ where: { id: 'hs-home-stretch' } });
  expect(await seedHomeSections(prisma)).toBe(1);
  const copied = await prisma.homeSection.findUniqueOrThrow({ where: { id: 'hs-home-stretch' }, include: { workouts: true } });
  expect(copied.showOnToday).toBe(stretch.showOnToday);
  expect(copied.todayOrder).toBe(stretch.sortOrder);
  expect(copied.todayImageUrl).toBe(stretch.imageUrl);
  expect(copied.workouts.filter(workout => workout.mode === 'auto' && workout.status === 'published')).toHaveLength(3);
  expect(await seedHomeSections(prisma)).toBe(0);
  const rows = await prisma.homeSection.findMany({ include: { workouts: true } });
  const keys = rows.map(row => `${row.slug}\0${row.place}`);
  expect(new Set(keys).size).toBe(keys.length);
  for (const place of ['home', 'gym'] as const) for (const slug of MUSCLES) {
    const row = rows.find(item => item.slug === slug && item.place === place);
    expect(row?.id).toBe(`hs-${place}-${slug}`);
    expect(row?.status).toBe('published');
    expect(row?.workouts.filter(workout => workout.mode === 'auto' && workout.status === 'published')).toHaveLength(3);
  }
  const cards = await prisma.homeCollection.findMany({ where: { status: 'published', showOnToday: true, place: { in: ['home', 'both'] } } });
  const chosen = new Map<string, (typeof cards)[number]>();
  for (const card of cards) {
    const previous = chosen.get(card.slug);
    if (!previous || card.place === 'home') chosen.set(card.slug, card);
  }
  const seeded = rows.filter(row => row.place === 'home' && row.id.startsWith('hs-'));
  for (const card of chosen.values()) {
    const section = seeded.find(row => row.slug === card.slug);
    expect(section?.showOnToday).toBe(true);
    expect(section?.todayOrder).toBe(card.sortOrder);
    if (card.imageUrl?.trim()) expect(section?.todayImageUrl).toBe(card.imageUrl.trim());
  }
  const shown = (await listHomeSections(null, 'home')).filter(section => section.showOnToday);
  const ordered = [...chosen.values()].sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
  const visible = shown.filter(section => chosen.has(section.slug)).sort((a, b) => a.todayOrder - b.todayOrder || a.slug.localeCompare(b.slug));
  expect(visible.map(section => section.slug)).toEqual(ordered.map(card => card.slug));
  for (const section of shown) {
    expect(section.workouts.map(workout => workout.id)).toContain(section.todayWorkoutId);
  }
});

test('Today rotates by the Yangon day and stays inside the group', () => {
  const workouts = [
    { id: 'a', title: { en: 'Alpha', my: 'က' } },
    { id: 'b', title: { en: 'Beta', my: 'ခ' } },
    { id: 'c', title: { en: 'Gamma', my: 'ဂ' } },
  ];
  const now = new Date('2026-06-01T00:00:00Z');
  const ids = workouts.map(workout => workout.id);
  const first = pickTodayWorkout(workouts, new Set(), now);
  const later = pickTodayWorkout(workouts, new Set(), new Date(now.getTime() + 86400000));
  expect(ids).toContain(first);
  expect(ids).toContain(later);
  expect(later).not.toBe(first);
  const chosen = workouts.find(workout => workout.id === first)!;
  const skipped = pickTodayWorkout(workouts, new Set([chosen.title.en]), now);
  expect(ids).toContain(skipped);
  expect(skipped).not.toBe(first);
  expect(pickTodayWorkout(workouts, new Set(workouts.flatMap(workout => [workout.title.en, workout.title.my])), now)).toBe(first);
});

test('curated items must be ready, unique and within the limit; an empty publish is refused', async () => {
  const saved = await saveHomeSection({ titleEn: 'Round4 probe', titleMy: 'စမ်းသပ်', muscles: ['all'], showOnToday: false, showOnWorkouts: true, status: 'published', place: 'home' });
  const section = saved.sections.find(row => row.titleEn === 'Round4 probe')!;
  probeId = section.id;
  sectionIds.push(section.id);
  const ready = await Promise.all([0, 1, 2].map(async index => {
    const move = await exercise(`Round4 move ${index}`);
    const video = await saveCatalogVideo(clip(move.id));
    return { exerciseId: move.id, catalogVideoId: video.id };
  }));
  const draftMove = await exercise('Round4 draft');
  const draft = await saveCatalogVideo(clip(draftMove.id, { status: 'draft', rightsConfirmed: false }));
  const base = { sectionId: section.id, titleEn: 'Round4 curated', titleMy: 'ရွေးထား', imageUrl: IMAGE, minutes: 15 as const, mode: 'curated' as const, status: 'draft' as const };
  await expect(saveHomeWorkout({ ...base, extra: true })).rejects.toThrow();
  await expect(saveHomeWorkout({ ...base, items: Array.from({ length: 21 }, () => ready[0]) })).rejects.toThrow();
  await expect(saveHomeWorkout({ ...base, items: [ready[0], ready[0]] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  const other = await exercise('Round4 duplicate video');
  await expect(saveHomeWorkout({ ...base, items: [ready[0], { exerciseId: other.id, catalogVideoId: ready[0].catalogVideoId }] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(saveHomeWorkout({ ...base, items: [{ exerciseId: draftMove.id, catalogVideoId: draft.id }] })).rejects.toMatchObject({ code: 'VIDEO_NOT_READY' });
  const unsigned = await exercise('Round4 unsigned');
  const published = await saveCatalogVideo(clip(unsigned.id));
  await prisma.catalogVideo.update({ where: { id: published.id }, data: { rightsConfirmed: false } });
  await expect(saveHomeWorkout({ ...base, items: [{ exerciseId: unsigned.id, catalogVideoId: published.id }] })).rejects.toMatchObject({ code: 'VIDEO_NOT_READY' });
  await expect(saveHomeWorkout({ ...base, status: 'published', items: [] })).rejects.toMatchObject({ code: 'ITEMS_REQUIRED' });
  const stored = await saveHomeWorkout({ ...base, status: 'published', items: ready });
  const workout = stored.sections.find(row => row.id === section.id)!.workouts.find(row => row.titleEn === 'Round4 curated')!;
  curatedId = workout.id;
  expect(workout.items.map(item => item.exerciseId)).toEqual(ready.map(item => item.exerciseId));
  expect(workout.mode).toBe('curated');
});

test('a curated workout keeps saved order, skips a hidden video, and fails when none remain', async () => {
  const section = await prisma.homeSection.findFirstOrThrow({ where: { id: probeId }, include: { workouts: { include: { items: { orderBy: { position: 'asc' } } } } } });
  const workout = section.workouts.find(row => row.id === curatedId)!;
  const ids = workout.items.map(item => item.exerciseId);
  const plan = await previewQuickWorkout(userId, { focus: 'all', minutes: 15, location: 'home', workoutId: workout.id });
  expect(plan).toMatchObject({ mode: 'curated', workoutId: workout.id });
  expect(plan.items.map(item => item.id)).toEqual(ids);
  const hidden = workout.items[1].catalogVideoId!;
  await archiveCatalogVideo({ id: hidden });
  const skipped = await previewQuickWorkout(userId, { focus: 'all', minutes: 15, location: 'home', workoutId: workout.id });
  expect(skipped.items.map(item => item.id)).toEqual([ids[0], ids[2]]);
  await archiveCatalogVideo({ id: workout.items[0].catalogVideoId! });
  await archiveCatalogVideo({ id: workout.items[2].catalogVideoId! });
  await expect(previewQuickWorkout(userId, { focus: 'all', minutes: 15, location: 'home', workoutId: workout.id })).rejects.toMatchObject({ code: 'NOT_ENOUGH_EXERCISES' });
});

test('an automatic workout at the first position matches the workout without an id', async () => {
  const workout = await prisma.homeWorkout.findFirstOrThrow({
    where: { mode: 'auto', status: 'published', position: 0, section: { status: 'published', place: 'home', focus: 'all' } },
    include: { section: true },
    orderBy: { id: 'asc' },
  });
  const request = { focus: 'all' as const, minutes: workout.minutes as 10 | 15 | 20 | 30, location: 'home' as const, shuffle: 0 };
  const plain = await previewQuickWorkout(userId, request);
  const saved = await previewQuickWorkout(userId, { ...request, workoutId: workout.id });
  expect(saved.items.map(item => item.id)).toEqual(plain.items.map(item => item.id));
  expect(saved).not.toHaveProperty('mode');
});

test('a member does not see drafts, and section routes require the CMS session', async () => {
  const hidden = await saveHomeSection({ titleEn: 'Round4 hidden', titleMy: 'ဖျောက်', muscles: ['all'], showOnToday: true, showOnWorkouts: true, status: 'draft', place: 'home' });
  const draft = hidden.sections.find(row => row.titleEn === 'Round4 hidden')!;
  sectionIds.push(draft.id);
  await saveHomeWorkout({ sectionId: draft.id, titleEn: 'Round4 hidden workout', titleMy: 'ဖျောက်', imageUrl: IMAGE, minutes: 10, mode: 'auto', status: 'published' });
  const tucked = await saveHomeWorkout({ sectionId: probeId, titleEn: 'Round4 draft workout', titleMy: 'မူကြမ်း', imageUrl: IMAGE, minutes: 10, mode: 'auto', status: 'draft' });
  const tuckedId = tucked.sections.find(row => row.id === probeId)!.workouts.find(row => row.titleEn === 'Round4 draft workout')!.id;
  const visible = (await listHomeSections(userId, 'home')).find(section => section.id === probeId);
  expect(visible?.workouts.some(workout => workout.id === tuckedId)).toBe(false);
  expect((await listHomeSections(userId, 'home')).some(section => section.id === draft.id)).toBe(false);
  const publicList = await trainingGet(new Request('http://localhost:3000/api/training/sections?place=home'), { params: Promise.resolve({ path: ['sections'] }) });
  expect(publicList.status).toBe(200);
  expect((await publicList.json() as { id: string }[]).some(section => section.id === draft.id)).toBe(false);
  const open = new Request('http://localhost:3000/api/admin/sections?place=home');
  expect((await adminGet(open, { params: Promise.resolve({ path: ['sections'] }) })).status).toBe(401);
  const post = (path: string[]) => adminPost(new Request(`http://localhost:3000/api/admin/${path.join('/')}`, { method: 'POST', headers: { origin: 'http://localhost:3000' }, body: '{}' }), { params: Promise.resolve({ path }) });
  for (const path of [['sections', 'save'], ['sections', 'delete'], ['sections', 'reorder'], ['workouts', 'save'], ['workouts', 'delete'], ['workouts', 'reorder']]) expect((await post(path)).status).toBe(401);
  const cookie = cmsLogin({ username: 'cms-round4', password: 'cms-round4-password' }, 'round4').split(';')[0];
  const allowed = await adminGet(new Request('http://localhost:3000/api/admin/sections?place=home', { headers: { cookie } }), { params: Promise.resolve({ path: ['sections'] }) });
  expect(allowed.status).toBe(200);
  expect((await allowed.json()).sections.some((section: { id: string }) => section.id === draft.id)).toBe(true);
});

test('deleting a video that belongs to a workout names that workout', async () => {
  const section = await prisma.homeSection.findFirstOrThrow({ where: { id: probeId }, include: { workouts: { include: { items: true } } } });
  const workout = section.workouts.find(row => row.id === curatedId)!;
  const videoId = workout.items[0].catalogVideoId!;
  await expect(deleteCatalogVideo({ id: videoId, confirm: true })).rejects.toMatchObject({ code: 'VIDEO_IN_WORKOUT', details: { workout: 'Round4 curated' } });
  expect(await prisma.catalogVideo.findUnique({ where: { id: videoId } })).not.toBeNull();
  await deleteHomeSection({ id: section.id });
  sectionIds.splice(sectionIds.indexOf(section.id), 1);
  await deleteCatalogVideo({ id: videoId, confirm: true });
  expect(await prisma.catalogVideo.findUnique({ where: { id: videoId } })).toBeNull();
});
