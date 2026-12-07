import { expect, test } from 'vitest';
import { effectiveWaterMl, parseWaterGoal, waterTargetMl } from '../src/server/plan';

test('a saved water goal overrides the formula and a null goal restores it', () => {
  expect(waterTargetMl(70, false)).toBe(2450);
  expect(effectiveWaterMl(2500, 70, true)).toBe(2500);
  expect(effectiveWaterMl(null, 70, false)).toBe(2450);
  expect(parseWaterGoal({ goalMl: 2500 })).toEqual({ goalMl: 2500 });
  expect(parseWaterGoal({ goalMl: null })).toEqual({ goalMl: null });
  expect(() => parseWaterGoal({ goalMl: 500 })).toThrow();
  expect(() => parseWaterGoal({ goalMl: 7000 })).toThrow();
  expect(() => parseWaterGoal({ goalMl: 2600 })).toThrow();
  expect(() => parseWaterGoal({ goalMl: 2450 })).toThrow();
  expect(() => parseWaterGoal({ goalMl: 2500, userId: 'other' })).toThrow();
});
