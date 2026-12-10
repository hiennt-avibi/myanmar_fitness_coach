import { z } from 'zod';

export const WORKOUT_MINUTES = [10, 15, 20, 30, 45] as const;
export type WorkoutMinutes = (typeof WORKOUT_MINUTES)[number];

export const EXERCISES_FOR_MINUTES: Record<WorkoutMinutes, number> = {
  10: 3,
  15: 4,
  20: 4,
  30: 5,
  45: 6,
};

export function isWorkoutMinutes(value: number): value is WorkoutMinutes {
  return (WORKOUT_MINUTES as readonly number[]).includes(value);
}

export function nearestWorkoutMinutes(minutes: number): WorkoutMinutes {
  return WORKOUT_MINUTES.reduce((best, next) => Math.abs(next - minutes) < Math.abs(best - minutes) ? next : best);
}

export function exerciseCountFor(minutes: number): number {
  return EXERCISES_FOR_MINUTES[nearestWorkoutMinutes(minutes)];
}

export const workoutMinutesSchema = z.union(WORKOUT_MINUTES.map(minutes => z.literal(minutes)) as [
  z.ZodLiteral<WorkoutMinutes>,
  z.ZodLiteral<WorkoutMinutes>,
  ...z.ZodLiteral<WorkoutMinutes>[],
]);
