import { expect, test } from 'vitest';
import { setJourneyIntent, takeJourneyIntent } from '../src/shared/journey-intent';
test('flame intent opens Streak & badges once, then the Progress tab is back to the list (DEV-HOM-02)', () => {
  expect(takeJourneyIntent()).toBeNull();
  setJourneyIntent('streak');
  expect(takeJourneyIntent()).toBe('streak');
  expect(takeJourneyIntent()).toBeNull();
});
