import { STRENGTH_MET } from '@/shared/energy';
import { CARDIO_IDS } from '@/shared/plan';

// Same guest fallback as src/server/energy.ts (weightKg ?? 70).
export const DEFAULT_SECTION_WEIGHT_KG = 70;
export const CARDIO_MET = 8.0;
export const STRETCH_MET = 2.5;

export type SectionExercise = {
  id?: string;
  jumping?: boolean;
  cardio?: boolean;
  tags?: string[] | null;
};

export type SectionWorkoutMeta = {
  minutes: number;
  mode: 'auto' | 'curated';
  focus?: string;
  exercises?: SectionExercise[];
};

function tagsOf(exercise: SectionExercise): string[] {
  return Array.isArray(exercise.tags) ? exercise.tags : [];
}

/** Cardio/jumping from CMS ticks (`tags` jumping/cardio) or a known cardio catalogue id. */
export function isIntenseExercise(exercise: SectionExercise): boolean {
  const tags = tagsOf(exercise);
  if (exercise.jumping === true || tags.includes('jumping')) return true;
  if (exercise.cardio === true || tags.includes('cardio')) return true;
  return !!exercise.id && CARDIO_IDS.includes(exercise.id);
}

function exerciseMet(exercise: SectionExercise): number {
  if (isIntenseExercise(exercise)) return CARDIO_MET;
  const tags = tagsOf(exercise);
  if (tags.includes('warmup') || tags.includes('cooldown')) return STRETCH_MET;
  return STRENGTH_MET;
}

export function isIntenseWorkout(workout: SectionWorkoutMeta): boolean {
  if (workout.mode === 'curated') return (workout.exercises ?? []).some(isIntenseExercise);
  return workout.focus === 'cardio';
}

export function workoutMet(workout: SectionWorkoutMeta): number {
  if (workout.mode === 'curated' && (workout.exercises ?? []).length) {
    return Math.max(...workout.exercises!.map(exerciseMet));
  }
  if (workout.focus === 'cardio') return CARDIO_MET;
  if (workout.focus === 'stretch' || workout.focus === 'warmup') return STRETCH_MET;
  return STRENGTH_MET;
}

function roundTo5(value: number): number {
  return Math.round(value / 5) * 5;
}

export function workoutKcal(workout: SectionWorkoutMeta, weightKg: number): number {
  return roundTo5(workoutMet(workout) * weightKg * workout.minutes / 60);
}

/** Kcal of the longest published workout in a group (higher MET on a minutes tie). Empty group → null. Swap this later for an AI estimate. */
export function estimateSectionKcal({ workouts, weightKg }: { workouts: SectionWorkoutMeta[]; weightKg: number }): number | null {
  if (!workouts.length) return null;
  return workouts.reduce((best, workout) => {
    const kcal = workoutKcal(workout, weightKg);
    if (workout.minutes > best.minutes) return { minutes: workout.minutes, kcal };
    if (workout.minutes === best.minutes && kcal > best.kcal) return { minutes: workout.minutes, kcal };
    return best;
  }, { minutes: -1, kcal: -1 }).kcal;
}

export function sectionIntensity(workouts: SectionWorkoutMeta[]): 'intense' | 'moderate' {
  return workouts.some(isIntenseWorkout) ? 'intense' : 'moderate';
}
