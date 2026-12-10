import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { todayGroupLocked } from '../src/features/workouts/section-workouts';

test('a Today group stays behind the Premium lock and opens the shared list, not one workout', () => {
  expect(todayGroupLocked({ locked: false, focus: 'legs' }, true)).toBe(true);
  expect(todayGroupLocked({ locked: false, focus: 'stretch' }, true)).toBe(false);
  expect(todayGroupLocked({ locked: false, focus: 'all' }, true)).toBe(false);
  expect(todayGroupLocked({ locked: true, focus: 'stretch' }, false)).toBe(true);
  expect(todayGroupLocked({ locked: false, focus: 'legs' }, false)).toBe(false);
  const home = readFileSync(new URL('../src/features/home/home-view.tsx', import.meta.url), 'utf8');
  expect(home).toContain('SectionWorkouts');
  expect(home).toContain('PremiumTag');
  expect(home).not.toContain('todayWorkoutId');
  expect(home).not.toContain('selectedWorkout');
  const discover = readFileSync(new URL('../src/features/discover/discover-view.tsx', import.meta.url), 'utf8');
  expect(discover).toContain('<SectionWorkouts');
  expect(discover).not.toContain('mf-qc-list');
});
