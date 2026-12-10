import { readFileSync } from 'node:fs';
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

test('Today cards render full and short series spans', () => {
  const home = readFileSync(new URL('../src/features/home/home-view.tsx', import.meta.url), 'utf8');
  expect(home).toContain('className="mf-wk-series-full"');
  expect(home).toContain('className="mf-wk-series-short"');
  expect(home).toContain('ds.seriesWorkout.replace');
  expect(home).toContain('ds.seriesShort.replace');
  expect(home).toContain('PremiumTag');
  expect(home).toContain('todayGroupLocked');
});

test('series label CSS hides the full string from 700px up', () => {
  const css = readFileSync(new URL('../src/app/mf-v3.css', import.meta.url), 'utf8');
  expect(css).toContain('.mf-wk-series-full{display:none}');
  expect(css).toContain('.mf-wk-series-short{display:inline;flex:none;overflow:visible}');
  expect(css).toContain('@media (max-width:699.98px)');
  expect(css).toMatch(/@media \(max-width:699\.98px\)\{\s*\.mf-wk-series-full\{display:inline\}/);
  expect(css).toMatch(/@media \(max-width:699\.98px\)\{\s*\.mf-wk-series-full\{display:inline\}\s*\.mf-wk-series-short\{display:none\}/);
  expect(css).toContain('.mf-wk-sub>.mf-wk-series-full{min-width:0;overflow:hidden;text-overflow:ellipsis}');
  expect(css).not.toContain('.mf-wk-sub>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis}');
});
