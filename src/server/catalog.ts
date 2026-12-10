import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';
import { CMS_MUSCLES } from '@/shared/catalog-muscles';
import { HOME_EQUIPMENT } from '@/shared/exercise-place';
import { deleteUploadedMedia } from './catalog-media';
import { GROUP_FOCUS } from './catalog-groups';

// Global, owner-curated content; access to mutations is exclusively through authenticated CMS routes.
export const activeCatalog = { OR: [{ cmsManaged: false }, { catalogVideos: { some: { status: 'published' } } }] } satisfies Prisma.ExerciseWhereInput;
const mediaUrl = z.string().trim().max(1500).refine(v => /^\/(?:media\/|api\/media\/)[\w/.-]+$/.test(v) || (() => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; } })(), 'Use a local media path or HTTPS URL');
export const videoInput = z.object({
  id: z.string().max(150).optional(), exerciseId: z.string().min(1).max(150), trainerId: z.string().max(150).nullable().default(null),
  title: z.string().trim().min(1).max(160), url: mediaUrl, posterUrl: mediaUrl.nullable().default(null),
  status: z.enum(['draft', 'published', 'archived']), rightsConfirmed: z.boolean(),
  // optional loop window in seconds (the file is not changed); end must be at least 1 s after start
  trimStart: z.number().min(0).max(600).nullable().default(null), trimEnd: z.number().min(0.5).max(600).nullable().default(null),
  // optional: the exercise's worked muscles, main one first (stored on the exercise, not on the video)
  primaryMuscles: z.array(z.enum(CMS_MUSCLES)).min(1).max(6).optional(),
}).strict().refine(v => v.trimStart === null || v.trimEnd === null || v.trimEnd - v.trimStart >= 1, { message: 'TRIM_TOO_SHORT', path: ['trimEnd'] });
const trainerInput = z.object({ id: z.string().max(150).optional(), name: z.string().trim().min(1).max(100), bio: z.string().trim().max(600).default(''), active: z.boolean().default(true) }).strict();

export async function catalogContents() {
  const [videos, trainers, exercises] = await Promise.all([
    prisma.catalogVideo.findMany({ include: { trainer: true, exercise: { select: { id: true, name: true } } }, orderBy: { updatedAt: 'desc' } }),
    prisma.trainer.findMany({ orderBy: { name: 'asc' } }),
    prisma.exercise.findMany({ select: { id: true, name: true, primaryMuscles: true, equipment: true, difficulty: true, tracking: true, tags: true, guidance: true }, orderBy: { name: 'asc' } }),
  ]);
  return { videos, trainers, exercises };
}
async function syncExercise(tx: Prisma.TransactionClient, exerciseId: string) {
  const selected = await tx.catalogVideo.findFirst({ where: { exerciseId, status: 'published' }, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }] });
  await tx.exercise.update({ where: { id: exerciseId }, data: { cmsManaged: true, videoUrl: selected?.url ?? null, videoTrimStart: selected?.trimStart ?? null, videoTrimEnd: selected?.trimEnd ?? null, thumbnailUrl: selected?.posterUrl ?? null, mediaType: selected ? 'video' : 'none',
    ...(selected?.rightsConfirmed ? { mediaLicenseStatus: 'verified', mediaStatus: 'owner_approved', mediaSource: 'Owner-reviewed CMS upload' } : {}),
  } });
}
export async function saveCatalogVideo(raw: unknown) {
  const { id, primaryMuscles, ...data } = videoInput.parse(raw);
  if (data.status === 'published' && !data.rightsConfirmed) throw new ApiError(400, 'RIGHTS_REQUIRED');
  return prisma.$transaction(async tx => {
    if (!await tx.exercise.findUnique({ where: { id: data.exerciseId } })) throw new ApiError(400, 'UNKNOWN_EXERCISE');
    if (primaryMuscles) { const muscles = [...new Set(primaryMuscles)]; await tx.exercise.update({ where: { id: data.exerciseId }, data: { primaryMuscles: muscles, muscles } }); }
    if (data.trainerId && !await tx.trainer.findFirst({ where: { id: data.trainerId, active: true } })) throw new ApiError(400, 'TRAINER_UNAVAILABLE');
    const previous = id ? await tx.catalogVideo.findUnique({ where: { id } }) : null;
    if (id && !previous) throw new ApiError(404, 'NOT_FOUND');
    const row = id ? await tx.catalogVideo.update({ where: { id }, data }) : await tx.catalogVideo.create({ data });
    await syncExercise(tx, data.exerciseId);
    if (previous && previous.exerciseId !== data.exerciseId) await syncExercise(tx, previous.exerciseId);
    return row;
  });
}
export async function archiveCatalogVideo(raw: unknown) {
  const { id } = z.object({ id: z.string().min(1).max(150) }).strict().parse(raw);
  return prisma.$transaction(async tx => {
    const row = await tx.catalogVideo.findUnique({ where: { id } });
    if (!row) throw new ApiError(404, 'NOT_FOUND');
    await tx.catalogVideo.update({ where: { id }, data: { status: 'archived' } });
    await syncExercise(tx, row.exerciseId);
    return { ok: true };
  });
}
/** Permanently removes a video from the CMS. The exercise falls back to its newest other published video (or none);
 *  workout history keeps its exercise rows. An uploaded file is deleted when no other video uses it. */
export async function deleteCatalogVideo(raw: unknown) {
  const { id } = z.object({ id: z.string().min(1).max(150), confirm: z.literal(true) }).strict().parse(raw);
  const row = await prisma.$transaction(async tx => {
    const row = await tx.catalogVideo.findUnique({ where: { id } });
    if (!row) throw new ApiError(404, 'NOT_FOUND');
    const used = await tx.homeWorkoutItem.findMany({ where: { catalogVideoId: id }, include: { workout: { select: { title: true } } }, take: 8 });
    if (used.length) {
      const names = [...new Set(used.map(item => { const title = item.workout.title && typeof item.workout.title === 'object' ? item.workout.title as { en?: string } : {}; return title.en?.trim() || 'workout'; }))];
      throw new ApiError(409, 'VIDEO_IN_WORKOUT', { workout: names.join(', ') });
    }
    await tx.catalogVideo.delete({ where: { id } });
    await syncExercise(tx, row.exerciseId);
    return row;
  });
  for (const url of [row.url, row.posterUrl]) {
    if (url && !await prisma.catalogVideo.count({ where: { OR: [{ url }, { posterUrl: url }] } })) await deleteUploadedMedia(url);
  }
  return { ok: true };
}
export async function saveTrainer(raw: unknown) {
  const { id, ...data } = trainerInput.parse(raw);
  if (id && !await prisma.trainer.findUnique({ where: { id } })) throw new ApiError(404, 'NOT_FOUND');
  return id ? prisma.trainer.update({ where: { id }, data }) : prisma.trainer.create({ data });
}
// Basic exercise facts the owner sets in the CMS; the LLM reads them (with the name) to place and order moves.
// the CMS sets these movement tags (jumping: safety filters for knees / 65+ / health answers; cardio: Cardio group)
// plus group:<slug> for a custom group that exists; other tags of existing moves (knee-loaded, floor…) are kept
export const CMS_FLAGS = ['jumping','cardio','premium','warmup','cooldown'] as const; // premium: needs the package's full exercise library
const exerciseInput = z.object({ id: z.string().min(1).max(150).optional(),
  name: z.string().trim().min(1).max(160), // instructions are no longer edited in the CMS (owner decision); existing text is kept, new moves start empty
  instructions: z.string().trim().max(4000).optional(),
  places: z.array(z.enum(['home','gym'])).min(1).max(2),
  primaryMuscles: z.array(z.enum(CMS_MUSCLES)).min(1).max(6),
  equipment: z.array(z.enum(['body weight','machine','cable','barbell','dumbbell','bench','band'])).min(1).max(7),
  // level and tracking are chosen again in the CMS with one tap each (owner request 2026-12-03); optional, existing values are kept
  difficulty: z.enum(['beginner','intermediate','advanced']).optional(), tracking: z.enum(['timed','reps']).optional(),
  perSide: z.boolean().default(false),
  tags: z.array(z.union([z.enum(CMS_FLAGS), z.string().regex(GROUP_FOCUS)])).max(24).optional(),
}).strict();
/** Creates an exercise or updates an existing one (seed or CMS). Saved exercises become CMS-managed, so release seeds
 *  no longer overwrite them; fields the CMS does not send (instructions, level, tracking, tags) are kept. */
export async function saveCatalogExercise(raw: unknown) {
  const { id: existingId, places, ...data } = exerciseInput.parse(raw);
  if (places.includes('home') && data.equipment.some(e => !HOME_EQUIPMENT.includes(e))) throw new ApiError(400, 'HOME_EQUIPMENT_ONLY');
  const muscles = [...new Set(data.primaryMuscles)], placeTags = places.map(p => `catalog:${p}`);
  const replacing = data.tags !== undefined;
  const flagTags = (data.tags ?? []).filter((tag): tag is typeof CMS_FLAGS[number] => (CMS_FLAGS as readonly string[]).includes(tag));
  const groupTags = [...new Set((data.tags ?? []).filter(tag => tag.startsWith('group:')))];
  if (groupTags.length) {
    const slugs = groupTags.map(tag => tag.slice(6));
    const found = await prisma.catalogGroup.findMany({ where: { slug: { in: slugs } }, select: { slug: true } });
    if (found.length !== slugs.length) throw new ApiError(400, 'GROUP_UNKNOWN');
  }
  const submittedTags = replacing ? [...flagTags, ...groupTags] : [];
  if (existingId) {
    const old = await prisma.exercise.findUnique({ where: { id: existingId } });
    if (!old) throw new ApiError(404, 'NOT_FOUND');
    const kept = ((old.tags as string[]) ?? []).filter(tag => !tag.startsWith('catalog:') && !(replacing && (tag.startsWith('group:') || (CMS_FLAGS as readonly string[]).includes(tag))));
    return prisma.exercise.update({ where: { id: existingId }, data: { name: data.name, ...(data.instructions !== undefined ? { instructions: data.instructions } : {}), muscles, primaryMuscles: muscles,
      equipment: data.equipment, ...(data.difficulty ? { difficulty: data.difficulty } : {}), ...(data.tracking ? { tracking: data.tracking } : {}), tags: [...new Set([...placeTags, ...kept, ...submittedTags])],
      guidance: { ...((old.guidance as object | null) ?? {}), perSide: data.perSide }, cmsManaged: true } });
  }
  const id = `cms-${randomUUID()}`;
  return prisma.exercise.create({ data: { id, name: data.name, normalizedName: `${data.name.toLowerCase()}-${id}`, instructions: data.instructions ?? '',
    muscles, primaryMuscles: muscles, equipment: data.equipment, difficulty: data.difficulty ?? 'beginner',
    tracking: data.tracking ?? (places.includes('home') ? 'timed' : 'reps'), tags: [...placeTags, ...submittedTags], guidance: { perSide: data.perSide },
    source: 'owner-cms', sourceId: id, sourceUrl: '', dataLicense: 'owner-managed', attribution: 'Owner supplied', cmsManaged: true,
  } });
}
