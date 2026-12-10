import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';
import { activeCatalog } from './catalog';
import { libraryFilter } from './billing';
import { requireModeExercises } from './training-modes';
import { MAX_PROGRAMMES } from '@/shared/build-workout';
export { MAX_PROGRAMMES };

// "Build a workout" > Save as programme (My programmes). A saved programme is a WorkoutPlan owned by the signed-in user with
// source 'builder' and status 'programme' (never 'active': it must not change today's mission or the plan list). Its one
// PlanDay holds the moves; the training days always come from the user's current Training schedule, so nothing about
// the calendar is stored here. Saving is only a template: XP and streaks are still earned by verified sessions.
const row = z.object({ exerciseId: z.string().min(1).max(100), sets: z.number().int().min(1).max(8), reps: z.number().int().min(1).max(50),
  restSeconds: z.number().int().min(10).max(600).default(60), targetKg: z.number().min(0).max(400).default(0) }).strict();
export const programmeInput = z.object({ name: z.string().trim().min(2).max(60), exercises: z.array(row).min(1).max(20) }).strict()
  .refine(v => new Set(v.exercises.map(e => e.exerciseId)).size === v.exercises.length, 'DUPLICATE_EXERCISE');

const view = (p: { id: string; name: string; createdAt: Date; days: { exercises: { exerciseId: string; sets: number; reps: number; restSeconds: number; targetKg: number }[] }[] }) => {
  const exercises = (p.days[0]?.exercises ?? []).map(e => ({ exerciseId: e.exerciseId, sets: e.sets, reps: e.reps, restSeconds: e.restSeconds, targetKg: e.targetKg }));
  return { id: p.id, name: p.name, exerciseCount: exercises.length, exercises, createdAt: p.createdAt };
};
const include = { days: { orderBy: { order: 'asc' as const }, take: 1, include: { exercises: { orderBy: { order: 'asc' as const } } } } };

export async function listProgrammes(userId: string) {
  const rows = await prisma.workoutPlan.findMany({ where: { userId, source: 'builder', status: 'programme' }, orderBy: { createdAt: 'asc' }, include });
  return rows.map(view);
}

export async function saveProgramme(userId: string, raw: unknown) {
  const input = programmeInput.parse(raw), ids = input.exercises.map(e => e.exerciseId);
  if (await prisma.exercise.count({ where: { AND: [activeCatalog, { id: { in: ids } }] } }) !== ids.length) throw new ApiError(400, 'UNKNOWN_EXERCISE');
  // same package and place rules as a free workout with these moves
  await requireModeExercises(ids, userId);
  const allowed = await libraryFilter(userId);
  if (!(await prisma.exercise.findMany({ where: { id: { in: ids } }, select: { tags: true } })).every(allowed)) throw new ApiError(403, 'PREMIUM_REQUIRED', { feature: 'full_library' });
  // the limit check and the insert share one transaction; the response is sent only after it commits
  const saved = await prisma.$transaction(async tx => {
    if (await tx.workoutPlan.count({ where: { userId, source: 'builder', status: 'programme' } }) >= MAX_PROGRAMMES) throw new ApiError(400, 'TOO_MANY_PROGRAMMES');
    const name = input.name.normalize('NFC');
    return tx.workoutPlan.create({ data: { userId, name, goal: 'builder', weeks: 4, source: 'builder', status: 'programme',
      days: { create: { name, week: 1, weekday: 0, order: 0, exercises: { create: input.exercises.map((e, order) => ({ ...e, order })) } } } }, include });
  });
  return view(saved);
}

export async function deleteProgramme(userId: string, raw: unknown) {
  const { id } = z.object({ id: z.string().min(1).max(100) }).strict().parse(raw);
  const removed = await prisma.workoutPlan.deleteMany({ where: { id, userId, source: 'builder', status: 'programme' } });
  if (!removed.count) throw new ApiError(404, 'NOT_FOUND');
  return { id };
}
