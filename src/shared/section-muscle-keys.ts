/** Muscle ticks for CMS sections. Filter row may combine legs+glutes as “Chân · mông”. */
export const SECTION_MUSCLE_KEYS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'] as const;

const ALIAS: Record<string, string> = { abs: 'core' };

/** Map retired chips onto current keys. Does not write stored rows by itself. */
export function canonicalMuscles(muscles: string[]): string[] {
  const out: string[] = [];
  for (const raw of muscles) {
    const key = ALIAS[raw.trim()] ?? raw.trim();
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}
