import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import type { Exercise } from '../src/shared/types';
import { ExerciseVideoSheet, stopExerciseVideo } from '../src/features/plan/exercise-video-sheet';

vi.mock('@/shared/language', () => ({
  useLanguage: () => ({ locale: 'en', setLocale: () => {}, t: { close: 'Close' } }),
}));

function ex(over: Partial<Exercise> = {}): Exercise {
  return {
    id: 'ex1', name: 'Bodyweight Squat', instructions: 'Stand', muscles: ['quads'], equipment: ['body weight'],
    difficulty: 'beginner', source: 'test', sourceUrl: '', attribution: '', dataLicense: '', mediaStatus: 'ready',
    translations: [], videoUrl: '/v.mp4', thumbnailUrl: '/t.jpg', ...over,
  };
}

function render(node: ReturnType<typeof createElement>) {
  return renderToStaticMarkup(node);
}

test('open sheet is a dialog named after the exercise, with video and a Close control', () => {
  const html = render(createElement(ExerciseVideoSheet, { exercise: ex(), open: true, onClose: () => {} }));
  expect(html).toContain('<dialog');
  expect(html).toContain('aria-label="Bodyweight Squat"');
  expect(html).toContain('Bodyweight Squat');
  expect(html).toContain('aria-label="Close"');
  expect(html).toContain('<video');
  expect(html).toContain('src="/v.mp4"');
  expect(html).toContain('mf-ex-frame');
  expect(html).not.toMatch(/<video[^>]*\scontrols(?:[\s>=])/);
  expect(html).toContain('mf-ex-hud');
  expect(html).toContain('mf-ex-bar');
  expect(html).toContain('aria-label="Pause"');
  expect(html).toContain('aria-label="Sound off"');
  expect(html).toContain('aria-label="Full screen"');
  expect(html).toContain('0:00 / 0:00');
});

test('sheet without a video shows the thumbnail and noVideo copy', () => {
  const html = render(createElement(ExerciseVideoSheet, { exercise: ex({ videoUrl: null }), open: true, onClose: () => {} }));
  expect(html).toContain('<dialog');
  expect(html).toContain('Demonstration video not available yet');
  expect(html).toContain('src="/t.jpg"');
  expect(html).not.toContain('<video');
});

test('closed sheet renders nothing', () => {
  expect(render(createElement(ExerciseVideoSheet, { exercise: ex(), open: false, onClose: () => {} }))).toBe('');
});

test('stopExerciseVideo pauses the element', () => {
  const pause = vi.fn();
  stopExerciseVideo({ pause } as HTMLVideoElement);
  expect(pause).toHaveBeenCalledTimes(1);
  expect(() => stopExerciseVideo(null)).not.toThrow();
});

test('workout intro opens one sheet instead of an inline video', () => {
  const source = readFileSync(new URL('../src/features/plan/workout-intro.tsx', import.meta.url), 'utf8');
  expect(source).toContain('ExerciseVideoSheet');
  expect(source).toContain('aria-haspopup="dialog"');
  expect(source).not.toContain('mf-qw-video');
  expect(source).not.toContain('wi-video');
});

test('sheet video fills a 16:9 cover player with a custom overlay, not native chrome', () => {
  const css = readFileSync(new URL('../src/app/mf-workouts.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('.mf-ex-frame'));
  expect(block).toMatch(/\.mf-ex-frame\{[^}]*aspect-ratio:16\/9/);
  expect(block).toMatch(/\.mf-ex-frame video,\s*\.mf-ex-frame img\{[^}]*object-fit:cover/);
  expect(block).toContain('.mf-ex-hud');
  expect(block).toContain('.mf-ex-bar');
  expect(block).not.toMatch(/\.mf-ex-frame video[^}]*object-fit:contain/);
});
