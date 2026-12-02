import { expect, test } from 'vitest';
import { isMember, needsOnboarding } from '../src/shared/member-access';

test('public visitors and legacy guests never count as authenticated members', () => {
  expect(isMember(null)).toBe(false);
  expect(isMember(undefined)).toBe(false);
  expect(isMember({ isAnonymous: true })).toBe(false);
  expect(isMember({ isAnonymous: false })).toBe(true);
  expect(isMember({})).toBe(true); // accounts created before the anonymous plugin
});

test('all new or incomplete members onboard; completed returning members skip it', () => {
  expect(needsOnboarding(null)).toBe(true);
  expect(needsOnboarding(undefined)).toBe(true);
  expect(needsOnboarding({ onboarded: false })).toBe(true);
  expect(needsOnboarding({ onboarded: true })).toBe(false);
});
