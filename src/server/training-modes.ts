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
export async function resolveTrainingPlace(place: TrainingPlace) {
  return effectivePlace(place, await trainingModes());
}
export async function requireTrainingPlace(place: TrainingPlace) {
  if (!(await trainingModes())[place]) throw new ApiError(403, 'TRAINING_MODE_DISABLED');
}
export async function modeExerciseFilter() {
  const modes = await trainingModes();
  return (e: PlaceExercise) => (modes.home && modes.gym) || (modes.home && availableAt(e, 'home')) || (modes.gym && availableAt(e, 'gym'));
}
export async function requireModeExercises(ids: string[]) {
  const allowed = await modeExerciseFilter();
  const exercises = await prisma.exercise.findMany({ where: { id: { in: ids } } });
  if (exercises.some(e => !allowed({ ...e, equipment: e.equipment as string[] }))) throw new ApiError(403, 'TRAINING_MODE_DISABLED');
}
