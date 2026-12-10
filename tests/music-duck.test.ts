import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  DUCK_DOWN_MS, DUCK_HOLD_MS, DUCK_RATIO, DUCK_UP_MS, createDucker,
} from '../src/shared/music-duck';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => {
  vi.useRealTimers();
});

function make() {
  const levels: number[] = [];
  const ducker = createDucker({
    now: () => Date.now(),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
    onLevel: (level) => { levels.push(level); },
  });
  return { ducker, levels };
}

function sample(ducker: ReturnType<typeof createDucker>, ms: number, step = 50) {
  const seen: number[] = [];
  let left = ms;
  while (left > 0) {
    const chunk = Math.min(step, left);
    vi.advanceTimersByTime(chunk);
    left -= chunk;
    seen.push(ducker.level());
  }
  return seen;
}

test('one cue ramps down, holds, then ramps up', () => {
  const { ducker } = make();
  ducker.begin();
  expect(ducker.level()).toBe(1);
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  expect(ducker.level()).toBeCloseTo(DUCK_RATIO);
  ducker.end();
  const held = sample(ducker, DUCK_HOLD_MS);
  expect(Math.max(...held)).toBeCloseTo(DUCK_RATIO);
  expect(ducker.level()).toBeCloseTo(DUCK_RATIO);
  vi.advanceTimersByTime(DUCK_UP_MS);
  expect(ducker.level()).toBeCloseTo(1);
});

test('two cues 1.5s apart stay ducked until 2.5s after the second ends', () => {
  const { ducker } = make();
  ducker.begin();
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  ducker.end();
  const gap = sample(ducker, 1500);
  expect(Math.max(...gap)).toBeCloseTo(DUCK_RATIO);
  ducker.begin();
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  expect(ducker.level()).toBeCloseTo(DUCK_RATIO);
  ducker.end();
  const hold = sample(ducker, DUCK_HOLD_MS);
  expect(Math.max(...hold)).toBeCloseTo(DUCK_RATIO);
  expect(ducker.level()).toBeCloseTo(DUCK_RATIO);
});

test('two cues 4s apart recover in the gap then duck again', () => {
  const { ducker } = make();
  ducker.begin();
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  ducker.end();
  const untilHold = sample(ducker, DUCK_HOLD_MS);
  expect(Math.max(...untilHold)).toBeCloseTo(DUCK_RATIO);
  vi.advanceTimersByTime(DUCK_UP_MS);
  expect(ducker.level()).toBeCloseTo(1);
  const rest = DUCK_HOLD_MS + DUCK_UP_MS;
  expect(rest).toBeLessThan(4000);
  vi.advanceTimersByTime(4000 - rest);
  expect(ducker.level()).toBeCloseTo(1);
  ducker.begin();
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  expect(ducker.level()).toBeCloseTo(DUCK_RATIO);
});

test('countdown 5-1 every 1s stays ducked for the whole chain', () => {
  const { ducker } = make();
  ducker.begin();
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  expect(ducker.level()).toBeCloseTo(DUCK_RATIO);
  const seen: number[] = [];
  ducker.end();
  for (let n = 4; n >= 1; n--) {
    seen.push(...sample(ducker, 800));
    ducker.begin();
    seen.push(...sample(ducker, 200));
    ducker.end();
  }
  expect(Math.max(...seen)).toBeCloseTo(DUCK_RATIO);
  const after = sample(ducker, DUCK_HOLD_MS);
  expect(Math.max(...after)).toBeCloseTo(DUCK_RATIO);
});

test('overlapping begins only release after both ends plus hold; extra end is ignored', () => {
  const { ducker, levels } = make();
  ducker.begin();
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  ducker.begin();
  ducker.end();
  vi.advanceTimersByTime(DUCK_HOLD_MS + DUCK_UP_MS);
  expect(ducker.level()).toBeCloseTo(DUCK_RATIO);
  ducker.end();
  ducker.end();
  vi.advanceTimersByTime(DUCK_HOLD_MS);
  expect(ducker.level()).toBeCloseTo(DUCK_RATIO);
  vi.advanceTimersByTime(DUCK_UP_MS);
  expect(ducker.level()).toBeCloseTo(1);
  const before = levels.length;
  ducker.end();
  vi.advanceTimersByTime(DUCK_HOLD_MS + DUCK_UP_MS);
  expect(levels.length).toBe(before);
  expect(ducker.level()).toBeCloseTo(1);
});

test('release unducks immediately and cancels the hold timer', () => {
  const { ducker, levels } = make();
  ducker.begin();
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  ducker.end();
  ducker.release();
  expect(ducker.level()).toBe(1);
  const after = levels.length;
  vi.advanceTimersByTime(DUCK_HOLD_MS + DUCK_UP_MS + 1000);
  expect(levels.length).toBe(after);
  expect(ducker.level()).toBe(1);
});
