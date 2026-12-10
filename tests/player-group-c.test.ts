import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import adaptiveEn from '../src/locales/adaptive-en';
import adaptiveMy from '../src/locales/adaptive-my';
import trainingEn from '../src/locales/training-en';
import trainingMy from '../src/locales/training-my';

const read = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('DEV-PLY-01: the Get ready phase shows "Ready to go!" with a Start button and keeps the countdown', () => {
  const src = read('features/plan/guided-player.tsx');
  expect(src).toContain('ready?u.readyToGo');
  expect(src).toContain('className="pw-start"');
  expect(src).toContain('setCount(0)'); // Start ends the countdown early; the timer logic is unchanged
  expect(src).toContain('setCount(c => c - 1)');
  expect(trainingEn.ux.readyToGo).toBe('Ready to go!');
  expect(trainingMy.ux.readyToGo).toMatch(/[က-႟]/);
});

test('DEV-PLY-03: leaving the player returns to the tab it was opened from', () => {
  const player = read('features/plan/guided-player.tsx');
  const app = read('features/fitness-app.tsx');
  expect(player).toContain('goApp(workoutOrigin ?? v)');
  expect(app).toContain("if (view !== 'workout') workoutOrigin.current = view");
  expect(app).toContain('workoutOrigin:workoutOrigin.current');
});

test('DEV-PLY-02: voice button names its state and the player music button opens the track list', () => {
  const audio = read('features/plan/workout-audio.tsx');
  expect(audio).toContain('voice ? a.voiceOn : a.voiceOff');
  expect(audio).toContain('<MusicPicker player');
  expect(adaptiveEn.voiceOn).toBe('Spoken cues on');
  expect(adaptiveEn.voiceOff).toBe('Spoken cues off');
  expect(adaptiveMy.voiceOff).toMatch(/[က-႟]/);
});

test('DEV-WRK-02: full-screen exercise video has Exit full screen and a Close button', () => {
  const src = read('features/plan/exercise-video-sheet.tsx');
  expect(src).toContain('tt.adaptive.exitFullscreen');
  expect(src).toContain('mf-ex-close');
  expect(adaptiveEn.exitFullscreen).toBe('Exit full screen');
});

test('Exercise detail screen is gone: rows open the video box everywhere', () => {
  const view = read('features/exercises/exercise-view.tsx');
  const coach = read('features/training/coach-plan.tsx');
  const ctx = read('shared/app-context.tsx');
  expect(view).not.toContain('ExerciseDetail');
  expect(ctx).not.toContain('openExercise');
  expect(coach).toContain('<ExerciseVideoSheet');
  expect(coach).not.toContain('openExercise');
});

test('DEV-WRK-04/05: Workouts magnifier opens search directly, Close returns to Workouts, a result opens the video box', () => {
  const discover = read('features/discover/discover-view.tsx');
  const lib = read('features/exercises/exercise-library.tsx');
  expect(discover).toContain("sessionStorage.setItem('mingalar-lib-search', '1')");
  expect(lib).toContain("SEARCH_FROM_WORKOUTS = 'mingalar-lib-search'");
  expect(lib).toContain("if (fromWorkouts) { go('discover'); return; }");
  expect(lib).toContain('setVideo(e)');
  expect(lib).toContain('<ExerciseVideoSheet');
});
