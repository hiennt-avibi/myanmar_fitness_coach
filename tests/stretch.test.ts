import { expect, test } from 'vitest';
import { dayStretches, isStretch, pickStretches, stretchItemSeconds, stretchPool, stretchSeconds, trainedMuscles } from '../src/shared/stretch';

const v = (id: string, primaryMuscles: string[], tags = ['catalog:home', 'cooldown'], videoUrl: string | null = '/media/cms/x.mp4') =>
  ({ id, primaryMuscles, secondaryMuscles: [], tags, equipment: ['body weight'], videoUrl, cmsManaged: true });

test('only CMS "Giãn cơ" moves with a playable video are stretches; protected areas are left out', () => {
  const lib = [v('calf', ['calves']), v('nov', ['calves'], ['catalog:home', 'cooldown'], null), v('squat', ['quadriceps'], ['catalog:home']), v('toe', ['hamstring'], ['catalog:home', 'cooldown', 'back-loaded'])];
  expect(stretchPool(lib).map(e => e.id)).toEqual(['calf', 'toe']);
  expect(stretchPool(lib, new Set(['back-loaded'])).map(e => e.id)).toEqual(['calf']);
  expect(isStretch({ tags: ['cooldown'] })).toBe(true);
});

test('stretches for the muscles trained come first, deterministically, as 30 s timed items', () => {
  const pool = [v('a-side-bend', ['obliques']), v('b-calf', ['calves']), v('c-quad', ['quadriceps', 'gluteal'])];
  const byId = new Map([['squat', { primaryMuscles: ['quadriceps'], secondaryMuscles: ['calves'] }]]);
  const picked = pickStretches(trainedMuscles([{ id: 'squat' }], byId), pool, 2);
  expect(picked.map(i => i.id)).toEqual(['c-quad', 'b-calf']);
  expect(picked[0]).toMatchObject({ unit: 'seconds', target: 30, sets: 1 });
  expect(pickStretches({ primary: [] }, pool, 0)).toEqual([]);
  // time budget: ~20% of the workout (2-6 min) with a package, half for Free
  expect(stretchSeconds(15, true)).toBe(180); expect(stretchSeconds(15, false)).toBe(90); expect(stretchSeconds(45, true)).toBe(360); expect(stretchSeconds(10, false)).toBe(60);
  // the AI's picks come first when open; a pick that is not open falls back to the muscle match; few videos -> more sets
  const day = dayStretches(['b-calf', 'locked'], trainedMuscles([{ id: 'squat' }], byId), pool, 180);
  expect(day.map(i => i.id)).toEqual(['b-calf', 'c-quad', 'a-side-bend']);
  expect(day.reduce((n, i) => n + stretchItemSeconds(i), 0)).toBeGreaterThanOrEqual(160);
  expect(dayStretches(undefined, { primary: [] }, pool, 80).length).toBe(2);
});
