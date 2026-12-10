import { expect, test } from 'vitest';
import { musicChoiceAfter } from '../src/shared/music-choice';

test('music OK stores the draft and Cancel keeps the saved track', () => {
  expect(musicChoiceAfter('pump', 'pulse', 'ok')).toBe('pulse');
  expect(musicChoiceAfter('pump', 'pulse', 'cancel')).toBe('pump');
});
