import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { saveIntake } from '../src/server/intake';
import { seedHomeSections } from '../src/server/home-section-seed';
import { listHomeSections } from '../src/server/home-sections';
import { reorderHomeSections, saveHomeSection } from '../src/server/home-section-admin';
import { canonicalMuscles } from '../src/shared/section-muscle-keys';
import { assertMuscles, focusFromMuscles, musclesFromFocus } from '../src/server/section-muscles';
import { saveCatalogGroup } from '../src/server/catalog-groups';
import { previewQuickWorkout } from '../src/server/quick-workout';
import { groupOf, groupsOf } from '../src/shared/muscle-groups';
import { cmsLogin } from '../src/server/admin-auth';
import { GET as adminGet, POST as adminPost } from '../src/app/api/admin/[...path]/route';
import { DEFAULT_BODY_PREFERENCES } from '../src/shared/body-preferences';

const userId = `cms5-${Date.now()}`;
const sectionIds: string[] = [];
const groupIds: string[] = [];
const intake = {
  locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '',
  weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified',
  activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES,
  screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false,
};

const base = {
  titleEn: 'Round5 probe', titleMy: 'စမ်းသပ်', showOnToday: false, showOnWorkouts: true, status: 'published' as const, place: 'home' as const,
};

beforeAll(async () => {
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('ADMIN_USERNAME', 'cms-round5');
  vi.stubEnv('ADMIN_PASSWORD', 'cms-round5-password');
  vi.stubEnv('BETTER_AUTH_SECRET', 'round5-secret-at-least-32-characters');
  await seedHomeSections(prisma);
  await prisma.user.create({ data: { id: userId, name: 'CMS round5', email: `${userId}@example.test` } });
  await saveIntake(userId, intake);
});

afterAll(async () => {
  if (sectionIds.length) await prisma.homeSection.deleteMany({ where: { id: { in: sectionIds } } });
  if (groupIds.length) await prisma.catalogGroup.deleteMany({ where: { id: { in: groupIds } } });
  await prisma.user.deleteMany({ where: { id: userId } });
  vi.unstubAllEnvs();
  await prisma.$disconnect();
});

test('seeded sections keep muscles backfilled from focus', async () => {
  expect(await seedHomeSections(prisma)).toBe(0);
  const rows = await prisma.homeSection.findMany({ where: { id: { startsWith: 'hs-' } } });
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    const muscles = Array.isArray(row.muscles) ? row.muscles.filter((item): item is string => typeof item === 'string') : [];
    expect(muscles.length).toBeGreaterThan(0);
    expect(muscles).toEqual(musclesFromFocus(row.focus));
    expect(focusFromMuscles(muscles)).toBe(row.focus);
  }
});

test('focus helpers map combos, multi lists, and reject empty', () => {
  expect(musclesFromFocus('chest')).toEqual(['chest']);
  expect(canonicalMuscles(['abs', 'core'])).toEqual(['core']);
  expect(canonicalMuscles(['legs', 'glutes'])).toEqual(['legs', 'glutes']);
  expect(musclesFromFocus('upperCore')).toEqual(['chest', 'shoulders', 'core']);
  expect(musclesFromFocus('push')).toEqual(['chest', 'shoulders', 'arms']);
  expect(musclesFromFocus('pull')).toEqual(['back', 'arms']);
  expect(musclesFromFocus('multi:chest,core')).toEqual(['chest', 'core']);
  expect(focusFromMuscles(['chest'])).toBe('chest');
  expect(focusFromMuscles(['chest', 'shoulders', 'core'])).toBe('upperCore');
  expect(focusFromMuscles(['chest', 'shoulders', 'arms'])).toBe('push');
  expect(focusFromMuscles(['back', 'arms'])).toBe('pull');
  expect(focusFromMuscles(['chest', 'shoulders', 'arms', 'core'])).toBe('multi:chest,shoulders,arms,core');
  expect(() => focusFromMuscles([])).toThrow();
});

test('assertMuscles accepts 1–5 keys and rejects bad mixes', async () => {
  await expect(assertMuscles(['chest'])).resolves.toBeUndefined();
  await expect(assertMuscles(['glutes'])).resolves.toBeUndefined();
  await expect(assertMuscles(['warmup'])).resolves.toBeUndefined();
  await expect(assertMuscles(['abs'])).rejects.toMatchObject({ code: 'FOCUS_UNKNOWN' });
  await expect(assertMuscles(['chest', 'back', 'shoulders', 'arms', 'core'])).resolves.toBeUndefined();
  await expect(assertMuscles([])).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(assertMuscles(['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'])).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(assertMuscles(['chest', 'chest'])).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(assertMuscles(['nope'])).rejects.toMatchObject({ code: 'FOCUS_UNKNOWN' });
  await expect(assertMuscles(['stretch', 'chest'])).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(assertMuscles(['group:not-a-real-group'])).rejects.toMatchObject({ code: 'FOCUS_UNKNOWN' });
});

test('sections/save derives focus, keeps premium lock, and rejects invalid muscles', async () => {
  const single = await saveHomeSection({ ...base, titleEn: 'Round5 chest', muscles: ['chest'] });
  const chest = single.sections.find(row => row.titleEn === 'Round5 chest')!;
  sectionIds.push(chest.id);
  expect(chest).toMatchObject({ focus: 'chest', muscles: ['chest'], access: 'premium' });

  const combo = await saveHomeSection({ ...base, titleEn: 'Round5 upper', muscles: ['chest', 'shoulders', 'core'] });
  const upper = combo.sections.find(row => row.titleEn === 'Round5 upper')!;
  sectionIds.push(upper.id);
  expect(upper).toMatchObject({ focus: 'upperCore', muscles: ['chest', 'shoulders', 'core'], access: 'premium' });

  const multi = await saveHomeSection({ ...base, titleEn: 'Round5 multi', muscles: ['chest', 'shoulders', 'arms', 'core'] });
  const multiRow = multi.sections.find(row => row.titleEn === 'Round5 multi')!;
  sectionIds.push(multiRow.id);
  expect(multiRow).toMatchObject({
    focus: 'multi:chest,shoulders,arms,core',
    muscles: ['chest', 'shoulders', 'arms', 'core'],
    access: 'premium',
  });

  const free = await saveHomeSection({ ...base, titleEn: 'Round5 stretch', muscles: ['stretch'] });
  const stretch = free.sections.find(row => row.titleEn === 'Round5 stretch')!;
  sectionIds.push(stretch.id);
  expect(stretch).toMatchObject({ focus: 'stretch', muscles: ['stretch'], access: 'free' });

  await expect(saveHomeSection({ ...base, titleEn: 'Round5 empty', muscles: [] })).rejects.toThrow();
  await expect(saveHomeSection({
    ...base, titleEn: 'Round5 six', muscles: ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'],
  })).rejects.toThrow();
  const foldedAbs = await saveHomeSection({ ...base, titleEn: 'Round5 abs', muscles: ['abs'] });
  const abs = foldedAbs.sections.find(row => row.titleEn === 'Round5 abs')!;
  sectionIds.push(abs.id);
  expect(abs).toMatchObject({ focus: 'core', muscles: ['core'] });
  const savedGlutes = await saveHomeSection({ ...base, titleEn: 'Round5 glutes', muscles: ['glutes'] });
  const glutes = savedGlutes.sections.find(row => row.titleEn === 'Round5 glutes')!;
  sectionIds.push(glutes.id);
  expect(glutes).toMatchObject({ focus: 'glutes', muscles: ['glutes'] });
  const savedBoth = await saveHomeSection({ ...base, titleEn: 'Round5 legs glutes', muscles: ['legs', 'glutes'] });
  const legs = savedBoth.sections.find(row => row.titleEn === 'Round5 legs glutes')!;
  sectionIds.push(legs.id);
  expect(legs).toMatchObject({ focus: 'multi:legs,glutes', muscles: ['legs', 'glutes'] });
  const warmup = (await saveHomeSection({ ...base, titleEn: 'Round5 warmup', muscles: ['warmup'] })).sections.find(row => row.titleEn === 'Round5 warmup')!;
  sectionIds.push(warmup.id);
  expect(warmup).toMatchObject({ focus: 'warmup', muscles: ['warmup'], access: 'premium' });
  await expect(saveHomeSection({ ...base, titleEn: 'Round5 unknown', muscles: ['nope'] })).rejects.toMatchObject({ code: 'FOCUS_UNKNOWN' });
  await expect(saveHomeSection({ ...base, titleEn: 'Round5 special mix', muscles: ['cardio', 'chest'] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(saveHomeSection({ ...base, titleEn: 'Round5 warmup mix', muscles: ['warmup', 'chest'] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(saveHomeSection({ ...base, titleEn: 'Round5 extra', muscles: ['chest'], focus: 'chest' } as never)).rejects.toThrow();

  const hidden = await saveCatalogGroup({
    slug: `r5-hidden-${Date.now().toString(36)}`,
    titleVi: 'Ẩn', titleEn: 'Hidden', titleMy: 'ဖျောက်', status: 'hidden',
  });
  const group = hidden.groups.find(row => row.titleEn === 'Hidden')!;
  groupIds.push(group.id);
  await expect(saveHomeSection({ ...base, titleEn: 'Round5 hidden group', muscles: [`group:${group.slug}`] })).rejects.toMatchObject({ code: 'FOCUS_UNKNOWN' });
});

test('quick-plan with multi: returns moves in the listed groups and rejects unknown keys', async () => {
  const focus = 'multi:chest,shoulders,arms,core';
  const plan = await previewQuickWorkout(userId, { focus, minutes: 20, location: 'home' });
  expect(plan.items.length).toBeGreaterThan(0);
  const ids = plan.items.map(item => item.id);
  const rows = await prisma.exercise.findMany({ where: { id: { in: ids } }, select: { id: true, primaryMuscles: true } });
  const allowed = new Set(['chest', 'shoulders', 'arms', 'core']);
  for (const row of rows) {
    const primary = Array.isArray(row.primaryMuscles) ? row.primaryMuscles.filter((item): item is string => typeof item === 'string') : [];
    const hit = groupOf({ primaryMuscles: primary }) ?? groupsOf({ primaryMuscles: primary })[0];
    expect(hit && allowed.has(hit)).toBe(true);
  }
  await expect(previewQuickWorkout(userId, { focus: 'multi:chest,nope', minutes: 20, location: 'home' })).rejects.toMatchObject({ code: 'FOCUS_UNKNOWN' });
  await expect(previewQuickWorkout(userId, { focus: 'multi:stretch,chest', minutes: 20, location: 'home' })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
});

test('reorder writes todayOrder and HomeCollection rows stay put', async () => {
  const collectionsBefore = await prisma.homeCollection.count();
  const current = await prisma.homeSection.findMany({ where: { place: 'home' }, select: { id: true, workoutsOrder: true, todayOrder: true } });
  const byWorkouts = [...current].sort((a, b) => a.workoutsOrder - b.workoutsOrder || a.id.localeCompare(b.id)).map(row => row.id);
  const byToday = [...current].sort((a, b) => a.todayOrder - b.todayOrder || a.id.localeCompare(b.id)).map(row => row.id);
  const moved = [byWorkouts[1], byWorkouts[0], ...byWorkouts.slice(2)];
  try {
    const ordered = await reorderHomeSections({ place: 'home', workoutsOrder: moved, todayOrder: moved });
    expect(ordered.sections.find(row => row.id === byWorkouts[1])?.workoutsOrder).toBe(0);
    expect(ordered.sections.find(row => row.id === byWorkouts[0])?.workoutsOrder).toBe(1);
    expect(ordered.sections.find(row => row.id === byWorkouts[1])?.todayOrder).toBe(0);
    expect(ordered.sections.find(row => row.id === byWorkouts[0])?.todayOrder).toBe(1);
    await expect(reorderHomeSections({ place: 'home', workoutsOrder: moved.slice(1), todayOrder: moved })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  } finally {
    await reorderHomeSections({ place: 'home', workoutsOrder: byWorkouts, todayOrder: byToday });
  }
  expect(await prisma.homeCollection.count()).toBe(collectionsBefore);
  const today = (await listHomeSections(null, 'home')).filter(section => section.showOnToday);
  expect(today.length).toBeGreaterThan(0);
});

test('section admin routes stay behind the CMS session', async () => {
  const open = new Request('http://localhost:3000/api/admin/sections?place=home');
  expect((await adminGet(open, { params: Promise.resolve({ path: ['sections'] }) })).status).toBe(401);
  const post = (path: string[]) => adminPost(new Request(`http://localhost:3000/api/admin/${path.join('/')}`, {
    method: 'POST', headers: { origin: 'http://localhost:3000' }, body: '{}',
  }), { params: Promise.resolve({ path }) });
  for (const path of [['sections', 'save'], ['sections', 'delete'], ['sections', 'reorder']]) {
    expect((await post(path)).status).toBe(401);
  }
  const cookie = cmsLogin({ username: 'cms-round5', password: 'cms-round5-password' }, 'round5').split(';')[0];
  const allowed = await adminGet(new Request('http://localhost:3000/api/admin/sections?place=home', { headers: { cookie } }), {
    params: Promise.resolve({ path: ['sections'] }),
  });
  expect(allowed.status).toBe(200);
  expect((await allowed.json()).sections.length).toBeGreaterThan(0);
});
