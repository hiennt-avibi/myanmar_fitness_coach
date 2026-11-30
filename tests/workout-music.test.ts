import { afterAll, expect, test, vi } from 'vitest';
import { music } from '../src/features/plan/workout-music';

const elements: FakeAudio[] = [];
class FakeAudio {
  src = ''; loop = false; preload = ''; volume = 0; muted = false; currentTime = 0;
  constructor() { elements.push(this); }
  load() {} pause() {} play() { return Promise.resolve(); }
}
vi.stubGlobal('window', {});
vi.stubGlobal('Audio', FakeAudio);
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
afterAll(() => { music.stop(); vi.unstubAllGlobals(); });

test('preparation holds music low across both voice clips and the silent gap', () => {
  music.intro(true); music.play();
  const audio = elements[0];
  expect(audio.volume).toBeCloseTo(0.18);
  music.duck(true); music.duck(false); // first introduction ends
  expect(audio.volume).toBeCloseTo(0.18); // gap stays quiet
  music.duck(true); music.duck(false); // second introduction ends
  expect(audio.volume).toBeCloseTo(0.18);
  music.duck(true); music.intro(false); // enter the workout while Go is still speaking
  expect(audio.volume).toBeCloseTo(0.18);
  music.duck(false);
  expect(audio.volume).toBeCloseTo(0.55);
});
test('leaving preparation clears the quiet hold for the next music playback', () => {
  music.intro(true); music.duck(true); music.stop(); music.play();
  expect(elements[0].volume).toBeCloseTo(0.55);
});
