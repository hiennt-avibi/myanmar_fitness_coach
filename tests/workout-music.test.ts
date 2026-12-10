import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DUCK_DOWN_MS, DUCK_HOLD_MS, DUCK_RATIO, DUCK_UP_MS } from '../src/shared/music-duck';
import { music } from '../src/features/plan/workout-music';

const elements: FakeAudio[] = [];
class FakeAudio {
  src = ''; loop = false; preload = ''; volume = 0; muted = false; currentTime = 0;
  constructor() { elements.push(this); }
  load() {} pause() {} play() { return Promise.resolve(); }
}
const store: Record<string, string> = {};
vi.stubGlobal('window', {});
vi.stubGlobal('Audio', FakeAudio);
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v; },
});

const FULL = 0.55, INTRO = 0.18, DUCKED = FULL * DUCK_RATIO;

beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  vi.useFakeTimers();
  vi.setSystemTime(0);
  music.stop();
});
afterEach(() => {
  music.stop();
  vi.useRealTimers();
});

test('preparation holds music low across both voice clips and the silent gap', () => {
  music.intro(true); music.play();
  const audio = elements[0];
  expect(audio.volume).toBeCloseTo(INTRO);
  music.duck(true);
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  expect(audio.volume).toBeCloseTo(DUCKED);
  music.duck(false);
  vi.advanceTimersByTime(1500);
  expect(audio.volume).toBeCloseTo(DUCKED);
  music.duck(true);
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  music.duck(false);
  vi.advanceTimersByTime(DUCK_HOLD_MS + DUCK_UP_MS);
  expect(audio.volume).toBeCloseTo(INTRO);
  music.duck(true); music.intro(false);
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  expect(audio.volume).toBeCloseTo(DUCKED);
  music.duck(false);
  vi.advanceTimersByTime(DUCK_HOLD_MS);
  expect(audio.volume).toBeCloseTo(DUCKED);
  vi.advanceTimersByTime(DUCK_UP_MS);
  expect(audio.volume).toBeCloseTo(FULL);
});
test('leaving preparation clears the quiet hold for the next music playback', () => {
  music.intro(true); music.duck(true); music.stop(); music.play();
  expect(elements[0].volume).toBeCloseTo(FULL);
});
test('replacing a cue without duck(false) does not pump the music', () => {
  music.play();
  const audio = elements[0];
  music.duck(true);
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  expect(audio.volume).toBeCloseTo(DUCKED);
  music.duck(true);
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  expect(audio.volume).toBeCloseTo(DUCKED);
  music.duck(false);
  vi.advanceTimersByTime(DUCK_HOLD_MS + DUCK_UP_MS);
  expect(audio.volume).toBeCloseTo(DUCKED);
  music.duck(false);
  vi.advanceTimersByTime(DUCK_HOLD_MS);
  expect(audio.volume).toBeCloseTo(DUCKED);
  vi.advanceTimersByTime(DUCK_UP_MS);
  expect(audio.volume).toBeCloseTo(FULL);
});
test('releaseDuck restores full volume immediately', () => {
  music.play();
  music.duck(true);
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  music.releaseDuck();
  expect(elements[0].volume).toBeCloseTo(FULL);
  vi.advanceTimersByTime(DUCK_HOLD_MS + DUCK_UP_MS);
  expect(elements[0].volume).toBeCloseTo(FULL);
});
test('volume slider keeps the current duck factor', () => {
  music.play();
  music.duck(true);
  vi.advanceTimersByTime(DUCK_DOWN_MS);
  music.volume(0.8);
  expect(elements[0].volume).toBeCloseTo(0.8 * DUCK_RATIO);
});
