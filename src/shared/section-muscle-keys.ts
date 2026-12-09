/** Muscle groups the video library uses. `abs` was the old Core chip for Bụng; glutes belong with legs (Chân · mông). */
export const SECTION_MUSCLE_KEYS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'] as const;

const ALIAS: Record<string, string> = { abs: 'core', glutes: 'legs' };

/** Map retired chips onto the video-library group. Does not write stored rows by itself. */
export function canonicalMuscles(muscles: string[]): string[] {
  const out: string[] = [];
  for (const raw of muscles) {
    const key = ALIAS[raw.trim()] ?? raw.trim();
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}
