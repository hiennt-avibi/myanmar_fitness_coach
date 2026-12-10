// The six badges of Streak & badges (PO decision, matches the demo and DEV-PRG-02 "3 of 6 earned").
// Older achievement keys ('five', 'streak7'...) stay in the database untouched but are no longer shown or awarded.
export const BADGE_IDS = ['first', 'week4', 'record', 'ten', 'week8', 'water7'] as const;
export type BadgeId = (typeof BADGE_IDS)[number];
export const WATER_BADGE_DAYS = 7;
export const TEN_WORKOUTS = 10;
