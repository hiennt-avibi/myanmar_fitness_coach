import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { workoutExerciseChipCount } from '../src/features/admin/workout-chip';

test('workout chips use saved items for curated and the length table for auto', () => {
  expect(workoutExerciseChipCount({ mode: 'curated', minutes: 10, items: [{}, {}] })).toBe(2);
  expect(workoutExerciseChipCount({ mode: 'curated', minutes: 10, items: [{}, {}, {}, {}] })).toBe(4);
  expect(workoutExerciseChipCount({ mode: 'auto', minutes: 10, items: [] })).toBe(3);
  expect(workoutExerciseChipCount({ mode: 'auto', minutes: 45, items: [] })).toBe(6);
  expect(readFileSync('src/features/admin/components-view.tsx', 'utf8')).not.toContain('Video (');
  expect(readFileSync('src/features/admin/workout-form.tsx', 'utf8')).not.toContain('hc-auto-preview');
  expect(readFileSync('src/app/api/admin/[...path]/route.ts', 'utf8')).not.toContain('workout-preview');
});
