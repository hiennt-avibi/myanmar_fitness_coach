import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { GYM_BANNERS, HOME_BANNERS } from '@/features/home/workout-catalog';
import { FREE_FOCUS } from '@/shared/billing';
import { prisma } from '@/shared/lib/prisma';
import { workoutMinutesSchema } from '@/shared/workout-length';
import { ApiError } from './validation';
import { homeCollectionSeedRows } from './home-collection-seed';
import { GROUP_FOCUS, publishedGroupSlug } from './catalog-groups';

const PLACES = ['home', 'gym'] as const;
const FOCUSES = [...new Set([...HOME_BANNERS, ...GYM_BANNERS].map(b => b.focus))];
const CMS_IMAGE = /^\/api\/media\/[a-f0-9-]{36}\.(?:jpg|png|webp)$/;
const IMAGE_POS = /^(100|[1-9]?[0-9])% (100|[1-9]?[0-9])%$/;
const seedIds = () => new Set(homeCollectionSeedRows().map(row => row.id));

export type AdminCollectionCard = {
  id: string; slug: string; titleEn: string; titleMy: string; imageUrl: string; imagePos: string;
  minutes: number; place: string; focus: string | null; access: 'free' | 'premium'; showOnToday: boolean;
  sortOrder: number; status: 'draft' | 'published'; seed: boolean; mode: 'auto' | 'curated';
};

const saveSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  titleEn: z.string().trim().min(1).max(120),
  titleMy: z.string().trim().min(1).max(120),
  imageUrl: z.string().trim().min(1).max(300),
  imagePos: z.string().regex(IMAGE_POS),
  minutes: workoutMinutesSchema,
  place: z.enum(PLACES),
  showOnToday: z.boolean(),
  status: z.enum(['draft', 'published']),
  focus: z.string().trim().min(1).max(40).optional(),
}).strict().superRefine((value, context) => {
  if (!value.id && !value.focus) context.addIssue({ code: 'custom', path: ['focus'], message: 'FOCUS_REQUIRED' });
  if (value.id && value.focus !== undefined) context.addIssue({ code: 'custom', path: ['focus'], message: 'FOCUS_LOCKED' });
  if (value.focus && !FOCUSES.includes(value.focus) && !GROUP_FOCUS.test(value.focus)) context.addIssue({ code: 'custom', path: ['focus'], message: 'FOCUS_UNKNOWN' });
});

function view(row: { id: string; slug: string; title: unknown; imageUrl: string | null; imagePos: string; minutes: number; place: string; focus: string | null; access: string; showOnToday: boolean; sortOrder: number; status: string; mode: string }, seeded: Set<string>): AdminCollectionCard {
  const title = row.title && typeof row.title === 'object' ? row.title as Record<string, unknown> : {};
  return {
    id: row.id, slug: row.slug,
    titleEn: typeof title.en === 'string' ? title.en : '',
    titleMy: typeof title.my === 'string' ? title.my : '',
    imageUrl: row.imageUrl ?? '', imagePos: row.imagePos, minutes: row.minutes, place: row.place, focus: row.focus,
    access: row.access === 'free' ? 'free' : 'premium', showOnToday: row.showOnToday, sortOrder: row.sortOrder,
    status: row.status === 'published' ? 'published' : 'draft', seed: seeded.has(row.id),
    mode: row.mode === 'curated' ? 'curated' : 'auto',
  };
}

export async function listAdminCollections() {
  const seeded = seedIds();
  const rows = await prisma.homeCollection.findMany({ orderBy: [{ sortOrder: 'asc' }, { slug: 'asc' }] });
  return { cards: rows.map(row => view(row, seeded)) };
}

async function newSlug(place: string) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = `c-${randomBytes(4).toString('hex')}`;
    const hit = await prisma.homeCollection.findUnique({ where: { slug_place: { slug, place } } });
    if (!hit) return slug;
  }
  throw new ApiError(409, 'PLACE_TAKEN');
}

/** Create an auto card, or edit title, image, minutes, place, Today and published/hidden. Focus and access stay as stored. A custom group:<slug> is not a free focus, so the card stays premium. */
export async function saveHomeCollection(raw: unknown) {
  const input = saveSchema.parse(raw);
  if (input.focus && GROUP_FOCUS.test(input.focus) && !await publishedGroupSlug(input.focus.slice('group:'.length))) throw new ApiError(400, 'FOCUS_UNKNOWN');
  const existing = input.id ? await prisma.homeCollection.findUnique({ where: { id: input.id } }) : null;
  if (input.id && !existing) throw new ApiError(404, 'NOT_FOUND');
  const keptImage = existing != null && input.imageUrl === (existing.imageUrl ?? '');
  if (!keptImage && !CMS_IMAGE.test(input.imageUrl)) throw new ApiError(400, 'IMAGE_URL');
  const slug = existing?.slug ?? await newSlug(input.place);
  const clash = await prisma.homeCollection.findFirst({ where: { slug, place: input.place, ...(existing ? { NOT: { id: existing.id } } : {}) } });
  if (clash) throw new ApiError(409, 'PLACE_TAKEN');
  const title = { en: input.titleEn, my: input.titleMy };
  const data = { title, imageUrl: input.imageUrl, imagePos: input.imagePos, minutes: input.minutes, place: input.place, showOnToday: input.showOnToday, status: input.status };
  if (existing) await prisma.homeCollection.update({ where: { id: existing.id }, data });
  else {
    const focus = input.focus!;
    const max = await prisma.homeCollection.aggregate({ _max: { sortOrder: true } });
    await prisma.homeCollection.create({ data: {
      ...data, slug, focus, mode: 'auto',
      access: (FREE_FOCUS as readonly string[]).includes(focus) ? 'free' : 'premium',
      sortOrder: (max._max.sortOrder ?? -1) + 1,
    } });
  }
  return listAdminCollections();
}

/** Seed cards are hidden (draft), never removed. Any other card is deleted. */
export async function deleteHomeCollection(raw: unknown) {
  const { id } = z.object({ id: z.string().trim().min(1).max(100) }).strict().parse(raw);
  const row = await prisma.homeCollection.findUnique({ where: { id }, select: { id: true } });
  if (!row) throw new ApiError(404, 'NOT_FOUND');
  if (seedIds().has(id)) await prisma.homeCollection.update({ where: { id }, data: { status: 'draft' } });
  else await prisma.homeCollection.delete({ where: { id } });
  return listAdminCollections();
}

export async function reorderHomeCollections(raw: unknown) {
  const { ids } = z.object({ ids: z.array(z.string().trim().min(1).max(100)).min(1).max(200) }).strict().parse(raw);
  if (new Set(ids).size !== ids.length) throw new ApiError(400, 'INVALID_INPUT');
  const rows = await prisma.homeCollection.findMany({ select: { id: true } });
  const have = new Set(rows.map(row => row.id));
  if (ids.length !== rows.length || ids.some(id => !have.has(id))) throw new ApiError(400, 'INVALID_INPUT');
  await prisma.$transaction(ids.map((id, sortOrder) => prisma.homeCollection.update({ where: { id }, data: { sortOrder } })));
  return listAdminCollections();
}
