// One source for the body-number ranges accepted when SAVING (onboarding, Profile & body, Energy panel, server schemas).
// PO decision: height 110-190 cm, weight 30-200 kg, birth year 1940 .. (current year - 18), i.e. adults only.
// Stored profiles outside these ranges stay readable; only newly saved values are checked.
export const HEIGHT_CM = { min: 110, max: 190 } as const;
export const WEIGHT_KG = { min: 30, max: 200 } as const;
export const MIN_AGE = 18;
export const BIRTH_YEAR_MIN = 1940;
export const birthYearMax = (year = new Date().getUTCFullYear()) => year - MIN_AGE;
export const maxAge = (year = new Date().getUTCFullYear()) => year - BIRTH_YEAR_MIN;
export const clampTo = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
