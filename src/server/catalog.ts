import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';

// Global, owner-curated content; access to mutations is exclusively through authenticated CMS routes.
export const activeCatalog = { OR: [{ cmsManaged: false }, { catalogVideos: { some: { status: 'published' } } }] } satisfies Prisma.ExerciseWhereInput;
const mediaUrl = z.string().trim().max(1500).refine(v => /^\/(?:media\/|api\/media\/)[\w/.-]+$/.test(v) || (() => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; } })(), 'Use a local media path or HTTPS URL');
export const videoInput = z.object({
  id: z.string().max(150).optional(), exerciseId: z.string().min(1).max(150), trainerId: z.string().max(150).nullable().default(null),
  title: z.string().trim().min(1).max(160), url: mediaUrl, posterUrl: mediaUrl.nullable().default(null),
  status: z.enum(['draft', 'published', 'archived']), rightsConfirmed: z.boolean(),
}).strict();
const trainerInput = z.object({ id: z.string().max(150).optional(), name: z.string().trim().min(1).max(100), bio: z.string().trim().max(600).default(''), active: z.boolean().default(true) }).strict();

export async function catalogContents() {
  const [videos, trainers, exercises] = await Promise.all([
    prisma.catalogVideo.findMany({ include: { trainer: true, exercise: { select: { id: true, name: true } } }, orderBy: { updatedAt: 'desc' } }),
    prisma.trainer.findMany({ orderBy: { name: 'asc' } }),
    prisma.exercise.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);
  return { videos, trainers, exercises };
}
async function syncExercise(tx: Prisma.TransactionClient, exerciseId: string) {
  const selected = await tx.catalogVideo.findFirst({ where: { exerciseId, status: 'published' }, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }] });
  await tx.exercise.update({ where: { id: exerciseId }, data: { cmsManaged: true, videoUrl: selected?.url ?? null, thumbnailUrl: selected?.posterUrl ?? null, mediaType: selected ? 'video' : 'none',
    ...(selected?.rightsConfirmed ? { mediaLicenseStatus: 'verified', mediaStatus: 'owner_approved', mediaSource: 'Owner-reviewed CMS upload' } : {}),
  } });
}
export async function saveCatalogVideo(raw: unknown) {
  const { id, ...data } = videoInput.parse(raw);
  if (data.status === 'published' && !data.rightsConfirmed) throw new ApiError(400, 'RIGHTS_REQUIRED');
  return prisma.$transaction(async tx => {
    if (!await tx.exercise.findUnique({ where: { id: data.exerciseId } })) throw new ApiError(400, 'UNKNOWN_EXERCISE');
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
export async function saveTrainer(raw: unknown) {
  const { id, ...data } = trainerInput.parse(raw);
  if (id && !await prisma.trainer.findUnique({ where: { id } })) throw new ApiError(404, 'NOT_FOUND');
  return id ? prisma.trainer.update({ where: { id }, data }) : prisma.trainer.create({ data });
}
export async function createCatalogExercise(raw: unknown) {
  const data = z.object({ name: z.string().trim().min(1).max(160), instructions: z.string().trim().min(1).max(3000),
    primaryMuscles: z.array(z.enum(['chest','upper-back','lower-back','trapezius','front-deltoids','back-deltoids','biceps','triceps','quadriceps','hamstring','gluteal','calves','abs','obliques'])).min(1).max(6),
    equipment: z.array(z.enum(['body weight','machine','cable','barbell','dumbbell','bench','band'])).min(1).max(7),
    difficulty: z.enum(['beginner','intermediate','advanced']), tracking: z.enum(['timed','reps']), location: z.enum(['home','gym']),
    perSide: z.boolean().default(false),
    tags: z.array(z.enum(['cardio','jumping','knee-loaded','back-loaded','overhead','wrist-loaded','warmup','cooldown'])).max(8).default([]),
  }).strict().parse(raw);
  if (data.location === 'home' && data.equipment.some(e => e !== 'body weight')) throw new ApiError(400, 'HOME_BODYWEIGHT_ONLY');
  const id = `cms-${randomUUID()}`;
  return prisma.exercise.create({ data: { id, name: data.name, normalizedName: `${data.name.toLowerCase()}-${id}`, instructions: data.instructions,
    muscles: data.primaryMuscles, primaryMuscles: data.primaryMuscles, equipment: data.equipment, difficulty: data.difficulty,
    tracking: data.tracking, tags: [`catalog:${data.location}`, ...data.tags], guidance: { perSide: data.perSide },
    source: 'owner-cms', sourceId: id, sourceUrl: '', dataLicense: 'owner-managed', attribution: 'Owner supplied', cmsManaged: true,
  } });
}
