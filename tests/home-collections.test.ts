import { afterAll, beforeAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { featureOpen } from '../src/server/billing';
import { seedHomeCollections } from '../src/server/home-collection-seed';
import { listHomeCollections } from '../src/server/home-collections';
import { saveTrainingModes, trainingModes } from '../src/server/training-modes';
import { GYM_BANNERS, HOME_BANNERS, todayBanners } from '../src/features/home/workout-catalog';
import en from '../src/locales/training-en';
import my from '../src/locales/training-my';
import { GET, POST } from '../src/app/api/training/[...path]/route';

let original: { home: boolean; gym: boolean };
const shape = (cards: { key: string; minutes: number; img: string; pos: string; focus: string }[]) => cards.map(c => [c.key, c.minutes, c.img, c.pos, c.focus]);
const ctx = (path: string[]) => ({ params: Promise.resolve({ path }) });

beforeAll(async () => {
  original = await trainingModes();
  await saveTrainingModes({ home: true, gym: true });
  await seedHomeCollections(prisma);
});
afterAll(async () => {
  await prisma.homeCollectionItem.deleteMany({ where: { collection: { slug: { startsWith: 'zz-' } } } });
  await prisma.homeCollection.deleteMany({ where: { slug: { startsWith: 'zz-' } } });
  await saveTrainingModes(original);
  await prisma.$disconnect();
});

test('seeded cards match the static home and gym lists, including legs minutes and Today', async () => {
  await seedHomeCollections(prisma);
  const home = await listHomeCollections(null, 'home');
  const gym = await listHomeCollections(null, 'gym');
  expect(shape(home)).toEqual(shape(HOME_BANNERS));
  expect(shape(gym)).toEqual(shape(GYM_BANNERS));
  expect(home.find(c => c.key === 'legs')?.minutes).toBe(15);
  expect(gym.find(c => c.key === 'legs')?.minutes).toBe(20);
  expect(home.map(c => c.key)).toContain('stretch');
  expect(home[0]).toMatchObject({ key: 'stretch', focus: 'stretch', minutes: 10 });
  expect(gym.filter(c => c.showOnToday).map(c => c.key)).toEqual(todayBanners('gym').map(b => b.key));
  expect(home.every(c => c.showOnToday)).toBe(true);
  expect(home.find(c => c.key === 'stretch')?.title).toEqual({ en: en.ux.home.banners.stretch, my: my.ux.home.banners.stretch });
  expect(home.find(c => c.key === 'all')?.locked).toBe(false);
  expect(home.find(c => c.key === 'stretch')?.locked).toBe(false);
});

test('a draft stays hidden, a both-place card is shared, and the place-specific row wins', async () => {
  await prisma.homeCollection.createMany({ data: [
    { id: 'hc-test-draft', slug: 'zz-draft', title: { en: en.ux.home.banners.core, my: my.ux.home.banners.core }, imageUrl: '/images/poster/core.webp', minutes: 10, place: 'home', focus: 'core', access: 'premium', showOnToday: true, sortOrder: 40, status: 'draft' },
    { id: 'hc-test-live', slug: 'zz-live', title: { en: en.ux.home.banners.core, my: my.ux.home.banners.core }, imageUrl: '/images/poster/core.webp', minutes: 15, place: 'home', focus: 'core', access: 'premium', showOnToday: false, sortOrder: 41, status: 'published' },
    { id: 'hc-test-both', slug: 'zz-both', title: { en: en.ux.home.banners.all, my: my.ux.home.banners.all }, imageUrl: '/images/poster/full-body.webp', minutes: 20, place: 'both', focus: 'all', access: 'free', showOnToday: true, sortOrder: 42, status: 'published' },
    { id: 'hc-test-pref-home', slug: 'zz-pref', title: { en: en.ux.home.banners.legs, my: my.ux.home.banners.legs }, imageUrl: '/images/poster/legs.webp', minutes: 10, place: 'home', focus: 'legs', access: 'premium', showOnToday: true, sortOrder: 3, status: 'published' },
    { id: 'hc-test-pref-both', slug: 'zz-pref', title: { en: en.ux.home.banners.legs, my: my.ux.home.banners.legs }, imageUrl: '/images/poster/legs.webp', minutes: 30, place: 'both', focus: 'legs', access: 'premium', showOnToday: true, sortOrder: 9, status: 'published' },
    { id: 'hc-test-bad', slug: 'zz-bad', title: { en: '', my: '' }, imageUrl: '/images/poster/core.webp', minutes: 12, place: 'home', focus: 'core', access: 'premium', showOnToday: true, sortOrder: 43, status: 'published' },
  ] });
  try {
    const home = await listHomeCollections('not-a-user', 'home');
    const gym = await listHomeCollections('not-a-user', 'gym');
    const open = await featureOpen('not-a-user', 'workout_groups');
    expect(home.some(c => c.key === 'zz-draft')).toBe(false);
    expect(home.some(c => c.key === 'zz-bad')).toBe(false);
    expect(home.find(c => c.key === 'zz-live')).toMatchObject({ minutes: 15, showOnToday: false, locked: !open });
    expect(gym.some(c => c.key === 'zz-live')).toBe(false);
    expect(home.find(c => c.key === 'zz-both')?.locked).toBe(false);
    expect(gym.find(c => c.key === 'zz-both')?.minutes).toBe(20);
    expect(home.find(c => c.key === 'zz-pref')?.minutes).toBe(10);
    expect(gym.find(c => c.key === 'zz-pref')?.minutes).toBe(30);
  } finally {
    await prisma.homeCollection.deleteMany({ where: { slug: { startsWith: 'zz-' } } });
  }
});

test('home and gym switches hide that place, and one user does not change another user\'s cards', async () => {
  const before = await prisma.homeCollection.count();
  await saveTrainingModes({ home: true, gym: false });
  try {
    expect(await listHomeCollections(null, 'gym')).toEqual([]);
    expect((await listHomeCollections(null, 'home')).map(c => c.key)).toEqual(HOME_BANNERS.map(b => b.key));
    await saveTrainingModes({ home: false, gym: true });
    expect(await listHomeCollections(null, 'home')).toEqual([]);
    const a = await listHomeCollections('user-a-collections', 'gym');
    const b = await listHomeCollections('user-b-collections', 'gym');
    expect(a.map(c => c.key)).toEqual(b.map(c => c.key));
    expect(a.map(c => c.minutes)).toEqual(b.map(c => c.minutes));
    expect(await prisma.homeCollection.count()).toBe(before);
  } finally {
    await saveTrainingModes({ home: true, gym: true });
  }
});

test('an empty table falls back to the static banners', async () => {
  await prisma.homeCollectionItem.deleteMany();
  await prisma.homeCollection.deleteMany();
  try {
    expect(await prisma.homeCollection.count()).toBe(0);
    const home = await listHomeCollections(null, 'home');
    const gym = await listHomeCollections(null, 'gym');
    expect(shape(home)).toEqual(shape(HOME_BANNERS));
    expect(shape(gym)).toEqual(shape(GYM_BANNERS));
    expect(home.find(c => c.key === 'stretch')?.title.en).toBe(en.ux.home.banners.stretch);
    expect(home.find(c => c.key === 'stretch')?.title.my).toBe(my.ux.home.banners.stretch);
  } finally {
    await seedHomeCollections(prisma);
  }
});

test('GET collections is public for a valid place and does not accept a write', async () => {
  const missing = await GET(new Request('http://localhost/api/training/collections'), ctx(['collections']));
  expect(missing.status).toBe(400);
  const bad = await GET(new Request('http://localhost/api/training/collections?place=park'), ctx(['collections']));
  expect(bad.status).toBe(400);
  const ok = await GET(new Request('http://localhost/api/training/collections?place=home'), ctx(['collections']));
  expect(ok.status).toBe(200);
  const body = await ok.json() as { key: string }[];
  expect(body.map(c => c.key)).toEqual(HOME_BANNERS.map(b => b.key));
  const post = await POST(new Request('http://localhost/api/training/collections', { method: 'POST', headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' }, body: '{}' }), ctx(['collections']));
  expect(post.status).toBe(401);
});
