import { expect, test } from 'vitest';
import { dsUi } from '../src/locales/ds-ui';

test('every ds-ui locale has seriesShort with {n}', () => {
  const locales = Object.keys(dsUi) as Array<keyof typeof dsUi>;
  expect(locales.length).toBeGreaterThan(0);
  for (const locale of locales) {
    expect(dsUi[locale].seriesShort, locale).toContain('{n}');
    expect(dsUi[locale].seriesWorkout, locale).toContain('{n}');
  }
});

test('seriesShort drops the workout word from seriesWorkout', () => {
  expect(dsUi.en.seriesShort).toBe('{n} Series');
  expect(dsUi.en.seriesWorkout).toBe('{n} Series Workout');
  expect(dsUi.my.seriesShort).toBe('{n} စီးရီး');
  expect(dsUi.my.seriesWorkout).toBe('{n} စီးရီး လေ့ကျင့်ခန်း');
});
