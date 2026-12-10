import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { FREE_FOCUS } from '@/shared/billing';
import { prisma } from '@/shared/lib/prisma';
import { groupOf } from '@/shared/muscle-groups';
import { minutesFor } from '@/shared/plan';
import { suggestWorkout } from '@/shared/suggest';
import type { Exercise } from '@/shared/types';
import { canonicalMuscles } from '@/shared/section-muscle-keys';
import { exerciseCountFor, workoutMinutesSchema } from '@/shared/workout-length';
import { ApiError } from './validation';
import { assertMuscles, focusFromMuscles, musclesFromFocus, parseMuscles } from './section-muscles';

const PLACES = ['home', 'gym'] as const;
const CMS_IMAGE = /^\/api\/media\/[a-f0-9-]{36}\.(?:jpg|png|webp)$/;
const LOCAL_IMAGE = /^\/images\/[a-z0-9/_.-]+\.(?:jpg|png|webp)$/;
const IMAGE_POS = /^(100|[1-9]?[0-9])% (100|[1-9]?[0-9])%$/;
const seedSection = (id: string) => id.startsWith('hs-');
const seedWorkout = (id: string) => id.startsWith('hw-');

type TitleRow = { en?: string; my?: string };
type ItemRow = { exerciseId: string; catalogVideoId: string | null; position: number };
type WorkoutRow = {
  id: string; title: unknown; imageUrl: string | null; imagePos: string; minutes: number;
  mode: string; position: number; status: string; items: ItemRow[];
};
type SectionRow = {
  id: string; slug: string; place: string; title: unknown; focus: string | null; muscles: unknown;
  workoutsOrder: number; todayOrder: number; showOnWorkouts: boolean; showOnToday: boolean;
  todayImageUrl: string | null; todayImagePos: string; todayMinutes: number | null;
  access: string; status: string; workouts: WorkoutRow[];
};

const sectionSave = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  titleEn: z.string().trim().min(1).max(120),
  titleMy: z.string().trim().min(1).max(120),
  todayImageUrl: z.string().trim().max(300).nullable().optional(),
  todayImagePos: z.string().regex(IMAGE_POS).optional(),
  muscles: z.array(z.string().trim().min(1).max(40)).min(1).max(5),
  showOnToday: z.boolean(),
  showOnWorkouts: z.boolean(),
  status: z.enum(['draft', 'published']),
  place: z.enum(PLACES),
  todayMinutes: workoutMinutesSchema.nullable().optional(),
}).strict();

const itemSave = z.object({
  exerciseId: z.string().trim().min(1).max(150),
  catalogVideoId: z.string().trim().min(1).max(150).nullable().optional(),
}).strict();

const workoutSave = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  sectionId: z.string().trim().min(1).max(100),
  titleEn: z.string().trim().min(1).max(120),
  titleMy: z.string().trim().min(1).max(120),
  imageUrl: z.string().trim().min(1).max(300),
  imagePos: z.string().regex(IMAGE_POS).optional(),
  minutes: workoutMinutesSchema,
  mode: z.enum(['auto', 'curated']),
  status: z.enum(['draft', 'published']),
  items: z.array(itemSave).max(50).optional(),
}).strict();

const idSchema = z.object({ id: z.string().trim().min(1).max(100) }).strict();

function titles(raw: unknown): TitleRow {
  return raw && typeof raw === 'object' ? raw as TitleRow : {};
}

function viewWorkout(row: WorkoutRow) {
  const title = titles(row.title);
  return {
    id: row.id, titleEn: title.en ?? '', titleMy: title.my ?? '',
    imageUrl: row.imageUrl ?? '', imagePos: row.imagePos, minutes: row.minutes,
    mode: row.mode === 'curated' ? 'curated' as const : 'auto' as const,
    position: row.position, status: row.status === 'published' ? 'published' as const : 'draft' as const,
    seed: seedWorkout(row.id),
    items: [...row.items].sort((a, b) => a.position - b.position).map(item => ({
      exerciseId: item.exerciseId, catalogVideoId: item.catalogVideoId, position: item.position,
    })),
  };
}

function viewSection(row: SectionRow) {
  const title = titles(row.title);
  const muscles = canonicalMuscles(parseMuscles(row.muscles));
  return {
    id: row.id, slug: row.slug, place: row.place,
    titleEn: title.en ?? '', titleMy: title.my ?? '', focus: row.focus,
    muscles: muscles.length ? muscles : canonicalMuscles(musclesFromFocus(row.focus)),
    workoutsOrder: row.workoutsOrder, todayOrder: row.todayOrder,
    showOnWorkouts: row.showOnWorkouts, showOnToday: row.showOnToday,
    todayImageUrl: row.todayImageUrl ?? '', todayImagePos: row.todayImagePos, todayMinutes: row.todayMinutes,
    access: row.access === 'free' ? 'free' as const : 'premium' as const,
    status: row.status === 'published' ? 'published' as const : 'draft' as const,
    seed: seedSection(row.id),
    workouts: [...row.workouts].sort((a, b) => a.position - b.position).map(viewWorkout),
  };
}

export async function listAdminSections(place: 'home' | 'gym') {
  const rows = await prisma.homeSection.findMany({
    where: { place },
    orderBy: [{ workoutsOrder: 'asc' }, { slug: 'asc' }],
    include: { workouts: { orderBy: { position: 'asc' }, include: { items: { orderBy: { position: 'asc' } } } } },
  });
  return { sections: rows.map(viewSection) };
}

function acceptImage(url: string, previous: string | null) {
  if (previous != null && url === previous) return;
  if (!CMS_IMAGE.test(url) && !LOCAL_IMAGE.test(url)) throw new ApiError(400, 'IMAGE_URL');
}

async function newSlug(place: string) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = `s-${randomBytes(4).toString('hex')}`;
    const hit = await prisma.homeSection.findUnique({ where: { slug_place: { slug, place } } });
    if (!hit) return slug;
  }
  throw new ApiError(409, 'PLACE_TAKEN');
}

/** Create or edit a section. Access follows the derived focus and is not taken from the client. Seed sections stay in the table. */
export async function saveHomeSection(raw: unknown) {
  const input = sectionSave.parse(raw);
  const existing = input.id ? await prisma.homeSection.findUnique({ where: { id: input.id } }) : null;
  if (input.id && !existing) throw new ApiError(404, 'NOT_FOUND');
  const rawMuscles = [...new Set(input.muscles.map(key => key.trim()).filter(Boolean))];
  // A single combo key from the current select (upperCore/push/pull) expands to its muscle list.
  // abs (the old Core chip) folds into core. Stored rows are not rewritten until saved.
  const muscles = canonicalMuscles(rawMuscles.length === 1 ? musclesFromFocus(rawMuscles[0]) : rawMuscles);
  await assertMuscles(muscles);
  const focus = focusFromMuscles(muscles);
  const image = input.todayImageUrl?.trim() || null;
  if (image) acceptImage(image, existing?.todayImageUrl ?? null);
  const slug = existing?.slug ?? await newSlug(input.place);
  const clash = await prisma.homeSection.findFirst({ where: { slug, place: input.place, ...(existing ? { NOT: { id: existing.id } } : {}) } });
  if (clash) throw new ApiError(409, 'PLACE_TAKEN');
  const data = {
    title: { en: input.titleEn, my: input.titleMy },
    todayImageUrl: image, todayImagePos: input.todayImagePos ?? existing?.todayImagePos ?? '50% 40%',
    focus, muscles, showOnToday: input.showOnToday, showOnWorkouts: true, status: input.status, place: input.place,
    todayMinutes: input.todayMinutes === undefined ? existing?.todayMinutes ?? null : input.todayMinutes,
    access: (FREE_FOCUS as readonly string[]).includes(focus) ? 'free' : 'premium',
  };
  if (existing) await prisma.homeSection.update({ where: { id: existing.id }, data });
  else {
    const max = await prisma.homeSection.aggregate({ where: { place: input.place }, _max: { workoutsOrder: true, todayOrder: true } });
    await prisma.homeSection.create({ data: {
      ...data, id: `sec-${randomBytes(4).toString('hex')}`, slug,
      workoutsOrder: (max._max.workoutsOrder ?? -1) + 1, todayOrder: (max._max.todayOrder ?? -1) + 1,
    } });
  }
  return listAdminSections(input.place);
}

/** Seed sections are hidden, never removed. A section created in the CMS is deleted with its workouts. */
export async function deleteHomeSection(raw: unknown) {
  const { id } = idSchema.parse(raw);
  const row = await prisma.homeSection.findUnique({ where: { id }, select: { id: true, place: true } });
  if (!row || (row.place !== 'home' && row.place !== 'gym')) throw new ApiError(404, 'NOT_FOUND');
  if (seedSection(id)) await prisma.homeSection.update({ where: { id }, data: { status: 'draft' } });
  else await prisma.homeSection.delete({ where: { id } });
  return listAdminSections(row.place);
}

/** Both orders must list every section of that place once. */
export async function reorderHomeSections(raw: unknown) {
  const input = z.object({
    place: z.enum(PLACES),
    workoutsOrder: z.array(z.string().trim().min(1).max(100)).min(1).max(200),
    todayOrder: z.array(z.string().trim().min(1).max(100)).min(1).max(200),
  }).strict().parse(raw);
  const rows = await prisma.homeSection.findMany({ where: { place: input.place }, select: { id: true } });
  const have = new Set(rows.map(row => row.id));
  const same = (ids: string[]) => ids.length === rows.length && new Set(ids).size === ids.length && ids.every(id => have.has(id));
  if (!same(input.workoutsOrder) || !same(input.todayOrder)) throw new ApiError(400, 'INVALID_INPUT');
  await prisma.$transaction([
    ...input.workoutsOrder.map((id, workoutsOrder) => prisma.homeSection.update({ where: { id }, data: { workoutsOrder } })),
    ...input.todayOrder.map((id, todayOrder) => prisma.homeSection.update({ where: { id }, data: { todayOrder } })),
  ]);
  return listAdminSections(input.place);
}

async function readyItems(items: { exerciseId: string; catalogVideoId?: string | null }[]) {
  if (new Set(items.map(item => item.exerciseId)).size !== items.length) throw new ApiError(400, 'INVALID_INPUT');
  const videoIds = items.map(item => item.catalogVideoId).filter((id): id is string => !!id);
  if (new Set(videoIds).size !== videoIds.length) throw new ApiError(400, 'INVALID_INPUT');
  const found = await prisma.exercise.findMany({ where: { id: { in: items.map(item => item.exerciseId) } }, select: { id: true } });
  if (found.length !== new Set(items.map(item => item.exerciseId)).size) throw new ApiError(400, 'UNKNOWN_EXERCISE');
  const chosen = videoIds.length ? await prisma.catalogVideo.findMany({ where: { id: { in: videoIds } } }) : [];
  const byId = new Map(chosen.map(video => [video.id, video]));
  const resolved: { exerciseId: string; catalogVideoId: string; position: number }[] = [];
  for (const [position, item] of items.entries()) {
    let catalogVideoId = item.catalogVideoId ?? null;
    if (catalogVideoId) {
      const video = byId.get(catalogVideoId);
      if (!video || video.exerciseId !== item.exerciseId || video.status !== 'published' || !video.rightsConfirmed) throw new ApiError(400, 'VIDEO_NOT_READY');
    } else {
      const video = await prisma.catalogVideo.findFirst({
        where: { exerciseId: item.exerciseId, status: 'published', rightsConfirmed: true },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      });
      if (!video) throw new ApiError(400, 'VIDEO_NOT_READY');
      catalogVideoId = video.id;
    }
    resolved.push({ exerciseId: item.exerciseId, catalogVideoId, position });
  }
  return resolved;
}

/** Create or edit one workout. A curated workout can be published only with at least one eligible video. Auto workouts store no items. */
export async function saveHomeWorkout(raw: unknown) {
  const input = workoutSave.parse(raw);
  const section = await prisma.homeSection.findUnique({ where: { id: input.sectionId }, select: { id: true, place: true } });
  if (!section || (section.place !== 'home' && section.place !== 'gym')) throw new ApiError(404, 'NOT_FOUND');
  const existing = input.id ? await prisma.homeWorkout.findUnique({ where: { id: input.id } }) : null;
  if (input.id && !existing) throw new ApiError(404, 'NOT_FOUND');
  if (existing && existing.sectionId !== section.id) throw new ApiError(400, 'INVALID_INPUT');
  acceptImage(input.imageUrl, existing?.imageUrl ?? null);
  if (input.mode === 'curated' && (input.items?.length ?? 0) > exerciseCountFor(input.minutes)) throw new ApiError(400, 'WORKOUT_TOO_MANY_ITEMS');
  const items = input.mode === 'curated' ? await readyItems(input.items ?? []) : [];
  if (input.status === 'published' && input.mode === 'curated' && items.length < 1) throw new ApiError(400, 'ITEMS_REQUIRED');
  const data = {
    sectionId: section.id, title: { en: input.titleEn, my: input.titleMy },
    imageUrl: input.imageUrl, imagePos: input.imagePos ?? existing?.imagePos ?? '50% 40%',
    minutes: input.minutes, mode: input.mode, status: input.status,
  };
  await prisma.$transaction(async tx => {
    if (existing) {
      await tx.homeWorkout.update({ where: { id: existing.id }, data });
      await tx.homeWorkoutItem.deleteMany({ where: { workoutId: existing.id } });
      if (items.length) await tx.homeWorkoutItem.createMany({ data: items.map(item => ({ ...item, workoutId: existing.id })) });
    } else {
      const max = await tx.homeWorkout.aggregate({ where: { sectionId: section.id }, _max: { position: true } });
      await tx.homeWorkout.create({ data: {
        ...data, id: `wk-${randomBytes(4).toString('hex')}`, position: (max._max.position ?? -1) + 1,
        items: { create: items },
      } });
    }
  });
  return listAdminSections(section.place);
}

/** Seed workouts are hidden, never removed. */
export async function deleteHomeWorkout(raw: unknown) {
  const { id } = idSchema.parse(raw);
  const row = await prisma.homeWorkout.findUnique({ where: { id }, select: { id: true, section: { select: { place: true } } } });
  if (!row || (row.section.place !== 'home' && row.section.place !== 'gym')) throw new ApiError(404, 'NOT_FOUND');
  if (seedWorkout(id)) await prisma.homeWorkout.update({ where: { id }, data: { status: 'draft' } });
  else await prisma.homeWorkout.delete({ where: { id } });
  return listAdminSections(row.section.place);
}

export async function reorderHomeWorkouts(raw: unknown) {
  const input = z.object({
    sectionId: z.string().trim().min(1).max(100),
    ids: z.array(z.string().trim().min(1).max(100)).min(1).max(50),
  }).strict().parse(raw);
  const section = await prisma.homeSection.findUnique({ where: { id: input.sectionId }, select: { place: true, workouts: { select: { id: true } } } });
  if (!section || (section.place !== 'home' && section.place !== 'gym')) throw new ApiError(404, 'NOT_FOUND');
  const have = new Set(section.workouts.map(workout => workout.id));
  if (input.ids.length !== section.workouts.length || new Set(input.ids).size !== input.ids.length || input.ids.some(id => !have.has(id))) throw new ApiError(400, 'INVALID_INPUT');
  await prisma.$transaction([
    ...input.ids.map((id, index) => prisma.homeWorkout.update({ where: { id }, data: { position: -1 - index } })),
    ...input.ids.map((id, position) => prisma.homeWorkout.update({ where: { id }, data: { position } })),
  ]);
  return listAdminSections(section.place);
}

function asPreviewMove(row: {
  id: string; name: string; difficulty: string; tracking: string;
  equipment: unknown; primaryMuscles: unknown; secondaryMuscles: unknown;
  tags: unknown; guidance: unknown; cmsManaged: boolean; videoUrl: string | null;
}): Exercise {
  const list = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  const guidance = row.guidance && typeof row.guidance === 'object' ? row.guidance as Exercise['guidance'] : {};
  return {
    id: row.id, name: row.name, instructions: '', muscles: list(row.primaryMuscles),
    equipment: list(row.equipment), difficulty: row.difficulty, source: '', sourceUrl: '',
    attribution: '', dataLicense: '', mediaStatus: '', primaryMuscles: list(row.primaryMuscles),
    secondaryMuscles: list(row.secondaryMuscles), tags: list(row.tags), tracking: row.tracking,
    guidance, translations: [], cmsManaged: row.cmsManaged, videoUrl: row.videoUrl,
  };
}

/** Example auto picks for the CMS form: same published+rights catalog as the picker, then suggestWorkout. */
export async function previewHomeWorkout(raw: unknown) {
  const input = z.object({
    sectionId: z.string().trim().min(1).max(100).optional(),
    minutes: z.coerce.number().pipe(workoutMinutesSchema),
    focus: z.string().trim().min(1).max(200).optional(),
    place: z.enum(PLACES).optional(),
  }).strict().parse(raw);
  let focus = input.focus?.trim() || '';
  let place: 'home' | 'gym' = input.place ?? 'home';
  if (input.sectionId) {
    const section = await prisma.homeSection.findUnique({ where: { id: input.sectionId } });
    if (!section || (section.place !== 'home' && section.place !== 'gym')) throw new ApiError(404, 'NOT_FOUND');
    focus = section.focus?.trim() || 'all';
    place = section.place === 'gym' ? 'gym' : 'home';
  } else if (!focus) {
    throw new ApiError(400, 'FOCUS_REQUIRED');
  }
  const videos = await prisma.catalogVideo.findMany({
    where: { status: 'published', rightsConfirmed: true },
    include: { exercise: true },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
  });
  const byExercise = new Map<string, (typeof videos)[number]>();
  for (const video of videos) {
    if (!byExercise.has(video.exerciseId)) byExercise.set(video.exerciseId, video);
  }
  const library = [...byExercise.values()].map(video => asPreviewMove({ ...video.exercise, videoUrl: video.url, cmsManaged: true }));
  const suggested = suggestWorkout(library, { focus, minutes: input.minutes, location: place, level: 'beginner' });
  const want = exerciseCountFor(input.minutes);
  const items = suggested.items.map(item => {
    const video = byExercise.get(item.id);
    const muscles = Array.isArray(video?.exercise.primaryMuscles)
      ? video.exercise.primaryMuscles.filter((muscle): muscle is string => typeof muscle === 'string')
      : [];
    return {
      exerciseId: item.id,
      catalogVideoId: video?.id ?? null,
      title: video?.title ?? video?.exercise.name ?? item.id,
      name: video?.exercise.name ?? item.id,
      posterUrl: video?.posterUrl ?? null,
      muscle: groupOf({ primaryMuscles: muscles }) ?? muscles[0] ?? '',
      unit: item.unit,
      target: item.target,
      sets: item.sets,
    };
  });
  return { items, minutes: minutesFor(suggested.items) || suggested.minutes, want, short: items.length < want, focus, place };
}
