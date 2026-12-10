import type { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';

type Writer = PrismaClient | Prisma.TransactionClient;

/** Built-in focus and muscle names. A custom slug must not reuse one. */
export const RESERVED_GROUP_SLUGS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'glutes', 'abs', 'prep', 'all', 'upper', 'push', 'pull', 'stretch', 'warmup', 'cardio', 'upperCore'] as const;
const SLUG = /^[a-z0-9-]{1,30}$/;
export const GROUP_FOCUS = /^group:[a-z0-9-]{1,30}$/;
const titleText = z.string().trim().min(1).max(40);

const saveSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  slug: z.string().trim().regex(SLUG).optional(),
  titleVi: titleText,
  titleEn: titleText,
  titleMy: titleText,
  status: z.enum(['published', 'hidden']).optional(),
}).strict();

type GroupRow = { id: string; slug: string; title: unknown; sortOrder: number; status: string };

function view(row: GroupRow) {
  const title = row.title && typeof row.title === 'object' ? row.title as Record<string, unknown> : {};
  return {
    id: row.id, slug: row.slug, sortOrder: row.sortOrder,
    status: row.status === 'hidden' ? 'hidden' as const : 'published' as const,
    titleVi: typeof title.vi === 'string' ? title.vi : '',
    titleEn: typeof title.en === 'string' ? title.en : '',
    titleMy: typeof title.my === 'string' ? title.my : '',
  };
}

export async function listCatalogGroups() {
  const rows = await prisma.catalogGroup.findMany({ orderBy: [{ sortOrder: 'asc' }, { slug: 'asc' }] });
  return { groups: rows.map(view) };
}

export async function publishedGroupSlug(slug: string) {
  const row = await prisma.catalogGroup.findUnique({ where: { slug }, select: { status: true } });
  return row?.status === 'published';
}

/** Create a group, or rename / hide an existing one. The slug is fixed after create. */
export async function saveCatalogGroup(raw: unknown) {
  const input = saveSchema.parse(raw);
  const title = { vi: input.titleVi, en: input.titleEn, my: input.titleMy };
  const existing = input.id ? await prisma.catalogGroup.findUnique({ where: { id: input.id } }) : null;
  if (input.id && !existing) throw new ApiError(404, 'NOT_FOUND');
  if (existing) {
    if (input.slug && input.slug !== existing.slug) throw new ApiError(400, 'SLUG_LOCKED');
    await prisma.catalogGroup.update({ where: { id: existing.id }, data: { title, ...(input.status ? { status: input.status } : {}) } });
  } else {
    if (!input.slug) throw new ApiError(400, 'SLUG_REQUIRED');
    if ((RESERVED_GROUP_SLUGS as readonly string[]).includes(input.slug)) throw new ApiError(400, 'SLUG_RESERVED');
    const taken = await prisma.catalogGroup.findUnique({ where: { slug: input.slug }, select: { id: true } });
    if (taken) throw new ApiError(409, 'SLUG_TAKEN');
    const max = await prisma.catalogGroup.aggregate({ _max: { sortOrder: true } });
    await prisma.catalogGroup.create({ data: { slug: input.slug, title, status: input.status ?? 'published', sortOrder: (max._max.sortOrder ?? -1) + 1 } });
  }
  return listCatalogGroups();
}

/** Delete only when no exercise carries the tag and no card uses the focus. A card forces hide instead. */
export async function deleteCatalogGroup(raw: unknown) {
  const { id } = z.object({ id: z.string().trim().min(1).max(100) }).strict().parse(raw);
  const row = await prisma.catalogGroup.findUnique({ where: { id }, select: { id: true, slug: true } });
  if (!row) throw new ApiError(404, 'NOT_FOUND');
  const tag = `group:${row.slug}`;
  const exercises = await prisma.exercise.findMany({ select: { tags: true } });
  const count = exercises.filter(exercise => Array.isArray(exercise.tags) && (exercise.tags as unknown[]).includes(tag)).length;
  if (count > 0) throw new ApiError(409, 'GROUP_IN_USE', { count });
  const card = await prisma.homeCollection.findFirst({ where: { focus: tag }, select: { id: true } });
  if (card) throw new ApiError(409, 'GROUP_ON_CARD');
  await prisma.catalogGroup.delete({ where: { id: row.id } });
  return listCatalogGroups();
}

/** Yoga is the first custom group. A later rename or hide is left in place. */
export async function seedCatalogGroups(db: Writer) {
  const hit = await db.catalogGroup.findUnique({ where: { slug: 'yoga' }, select: { id: true } });
  if (hit) return 0;
  await db.catalogGroup.create({ data: { id: 'cg-yoga', slug: 'yoga', title: { vi: 'Yoga', en: 'Yoga', my: 'ယောဂ' }, sortOrder: 0, status: 'published' } });
  return 1;
}
