import { exerciseCountFor } from '@/shared/workout-length';

/** CMS Workouts cards: curated uses saved videos; auto uses the fixed length table. */
export function workoutExerciseChipCount(workout: { mode: string; minutes: number; items: unknown[] }) {
  return workout.mode === 'curated' ? workout.items.length : exerciseCountFor(workout.minutes);
}
