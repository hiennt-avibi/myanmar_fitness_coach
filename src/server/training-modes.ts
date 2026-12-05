import { isStretch } from '@/shared/stretch';
import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';
import { DEFAULT_TRAINING_MODES, effectivePlace, type TrainingPlace } from '@/shared/training-modes';
import { availableAt, type PlaceExercise } from '@/shared/exercise-place';

export async function trainingModes() {
  const row = await prisma.trainingSetting.findUnique({ where: { id: 'main' } });
  return row ? { home: row.home, gym: row.gym } : DEFAULT_TRAINING_MODES;
}
export async function saveTrainingModes(raw: unknown) {
  const modes = z.object({ home: z.boolean(), gym: z.boolean() }).strict().parse(raw);
  if (!modes.home && !modes.gym) throw new ApiError(400, 'TRAINING_MODE_REQUIRED');
  await prisma.trainingSetting.upsert({ where: { id: 'main' }, create: { id: 'main', ...modes }, update: modes });
  return modes;
}
/** Gym is a package benefit when the CMS limits it (feature `gym`); without a user (CMS, jobs) only the global switch counts. */
async function gymOpen(userId?: string) {
  if (!userId) return true;
  const { featureOpen } = await import('./billing');
  return featureOpen(userId, 'gym');
}
/** Places this user can train in now: the CMS switches, and the gym only with the package benefit. */
export async function userModes(userId?: string) {
  const modes = await trainingModes();
  return modes.gym && !(await gymOpen(userId)) ? { ...modes, gym: false } : modes;
}
export async function resolveTrainingPlace(place: TrainingPlace, userId?: string) {
  const modes = await userModes(userId);
  return effectivePlace(place, modes.home || modes.gym ? modes : { home: true, gym: false });
}
export async function requireTrainingPlace(place: TrainingPlace, userId?: string) {
  if (!(await trainingModes())[place]) throw new ApiError(403, 'TRAINING_MODE_DISABLED');
  if (place === 'gym' && !(await gymOpen(userId))) throw new ApiError(403, 'PREMIUM_REQUIRED', { feature: 'gym' });
}
export async function modeExerciseFilter(userId?: string) {
  const modes = await userModes(userId);
  return (e: PlaceExercise) => (modes.home && modes.gym) || (modes.home && availableAt(e, 'home')) || (modes.gym && availableAt(e, 'gym'));
}
export async function requireModeExercises(ids: string[], userId?: string) {
  const [allowed, global] = await Promise.all([modeExerciseFilter(userId), modeExerciseFilter()]);
  const exercises = await prisma.exercise.findMany({ where: { id: { in: ids } } });
  // stretches (CMS "Giãn cơ") close any workout, at home or in the gym
  const blocked = exercises.filter(e => !isStretch(e) && !allowed({ ...e, equipment: e.equipment as string[] }));
  if (blocked.some(e => !global({ ...e, equipment: e.equipment as string[] }))) throw new ApiError(403, 'TRAINING_MODE_DISABLED');
  if (blocked.length) throw new ApiError(403, 'PREMIUM_REQUIRED', { feature: 'gym' });
}
