import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { seedHomeCollections } from '../src/server/home-collection-seed';
import { listHomeCollections } from '../src/server/home-collections';
import { deleteHomeCollection, listAdminCollections, reorderHomeCollections, saveHomeCollection } from '../src/server/home-collection-admin';
import { cmsLogin } from '../src/server/admin-auth';
import { GET, POST } from '../src/app/api/admin/[...path]/route';

const IMAGE = '/api/media/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.webp';
let snapshot: { id: string; sortOrder: number; status: string; title: unknown; minutes: number; place: string; imageUrl: string | null; imagePos: string; showOnToday: boolean }[] = [];

beforeAll(async () => {
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('ADMIN_USERNAME', 'cms-phase2');
  vi.stubEnv('ADMIN_PASSWORD', 'cms-phase2-password');
  vi.stubEnv('BETTER_AUTH_SECRET', 'phase2-secret-at-least-32-characters');
  await seedHomeCollections(prisma);
  snapshot = await prisma.homeCollection.findMany({ select: { id: true, sortOrder: true, status: true, title: true, minutes: true, place: true, imageUrl: true, imagePos: true, showOnToday: true } });
});
afterAll(async () => {
  await prisma.homeCollection.deleteMany({ where: { slug: { startsWith: 'c-' } } });
  for (const { id, ...data } of snapshot) await prisma.homeCollection.update({ where: { id }, data: { ...data, title: data.title ?? {} } });
  await prisma.$disconnect();
});

const card = (patch: Record<string, unknown> = {}) => ({
  titleEn: 'Zone core', titleMy: 'ဇုန်', imageUrl: IMAGE, imagePos: '50% 40%', minutes: 10 as const,
  place: 'home' as const, showOnToday: true, status: 'published' as const, focus: 'core', ...patch,
});

test('collection admin routes require the CMS session', async () => {
  const context = { params: Promise.resolve({ path: ['collections'] }) };
  expect((await GET(new Request('http://localhost:3000/api/admin/collections'), context)).status).toBe(401);
  expect((await POST(new Request('http://localhost:3000/api/admin/collections/save', { method: 'POST', headers: { origin: 'http://localhost:3000' }, body: '{}' }), { params: Promise.resolve({ path: ['collections', 'save'] }) })).status).toBe(401);
  const cookie = cmsLogin({ username: 'cms-phase2', password: 'cms-phase2-password' }, 'phase2').split(';')[0];
  const ok = await GET(new Request('http://localhost:3000/api/admin/collections', { headers: { cookie } }), context);
  expect(ok.status).toBe(200);
  expect((await ok.json()).cards.length).toBeGreaterThan(0);
});

test('save rejects extra fields, a foreign image, and a focus change', async () => {
  await expect(saveHomeCollection({ ...card(), extra: true })).rejects.toThrow();
  await expect(saveHomeCollection(card({ imageUrl: 'https://example.com/a.webp', focus: 'core' }))).rejects.toMatchObject({ code: 'IMAGE_URL' });
  await expect(saveHomeCollection(card({ place: 'both' }))).rejects.toThrow();
  const created = await saveHomeCollection(card({ status: 'draft' }));
  const id = created.cards.find(row => row.titleEn === 'Zone core')!.id;
  await expect(saveHomeCollection({ ...card({ id, status: 'draft' }), focus: 'legs' })).rejects.toThrow();
});

test('a new auto card keeps premium gating, and a draft stays off the app', async () => {
  const hidden = await saveHomeCollection(card({ titleEn: 'Hidden zone', status: 'draft', focus: 'legs' }));
  const hiddenId = hidden.cards.find(row => row.titleEn === 'Hidden zone')!;
  expect(hiddenId).toMatchObject({ access: 'premium', mode: 'auto', status: 'draft', seed: false });
  expect((await listHomeCollections(null, 'home')).some(row => row.id === hiddenId.id)).toBe(false);
  const open = await saveHomeCollection(card({ titleEn: 'Open stretch', focus: 'stretch', status: 'published', place: 'home' }));
  const row = open.cards.find(item => item.titleEn === 'Open stretch')!;
  expect(row.access).toBe('free');
  expect((await listHomeCollections(null, 'home')).find(item => item.id === row.id)?.title).toEqual({ en: 'Open stretch', my: 'ဇုန်' });
  expect((await listHomeCollections(null, 'gym')).some(item => item.id === row.id)).toBe(false);
});

test('editing title, minutes, place and image keeps a seeded poster and refuses a taken place', async () => {
  const seed = await prisma.homeCollection.findUniqueOrThrow({ where: { id: 'hc-home-core' } });
  try {
    const saved = await saveHomeCollection({
      id: seed.id, titleEn: 'Core edited', titleMy: 'ပြင်ထား', imageUrl: seed.imageUrl, imagePos: '20% 30%',
      minutes: 30, place: 'home', showOnToday: false, status: 'published',
    });
    expect(saved.cards.find(row => row.id === seed.id)).toMatchObject({ titleEn: 'Core edited', minutes: 30, imagePos: '20% 30%', showOnToday: false, imageUrl: seed.imageUrl });
    await expect(saveHomeCollection({
      id: seed.id, titleEn: 'Core edited', titleMy: 'ပြင်ထား', imageUrl: seed.imageUrl, imagePos: '20% 30%',
      minutes: 30, place: 'gym', showOnToday: false, status: 'published',
    })).rejects.toMatchObject({ code: 'PLACE_TAKEN' });
    expect((await prisma.homeCollection.findUniqueOrThrow({ where: { id: seed.id } })).place).toBe('home');
  } finally {
    await prisma.homeCollection.update({ where: { id: seed.id }, data: { title: seed.title ?? {}, imageUrl: seed.imageUrl, imagePos: seed.imagePos, minutes: seed.minutes, place: seed.place, showOnToday: seed.showOnToday, status: seed.status } });
  }
});

test('reorder writes the given order, and deleting a seed card only hides it', async () => {
  const current = await listAdminCollections();
  const ids = current.cards.map(row => row.id);
  const moved = [ids[1], ids[0], ...ids.slice(2)];
  const ordered = await reorderHomeCollections({ ids: moved });
  expect(ordered.cards.find(row => row.id === ids[1])?.sortOrder).toBe(0);
  expect(ordered.cards.find(row => row.id === ids[0])?.sortOrder).toBe(1);
  await expect(reorderHomeCollections({ ids: ids.slice(1) })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  const seed = await prisma.homeCollection.findUniqueOrThrow({ where: { id: 'hc-home-stretch' } });
  try {
    await deleteHomeCollection({ id: seed.id });
    expect((await prisma.homeCollection.findUnique({ where: { id: seed.id } }))?.status).toBe('draft');
    const custom = (await listAdminCollections()).cards.find(row => row.slug.startsWith('c-'));
    expect(custom).toBeTruthy();
    await deleteHomeCollection({ id: custom!.id });
    expect(await prisma.homeCollection.findUnique({ where: { id: custom!.id } })).toBeNull();
  } finally {
    await prisma.homeCollection.update({ where: { id: seed.id }, data: { status: seed.status } });
  }
});
