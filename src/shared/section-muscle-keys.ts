/** Muscle ticks for CMS sections. Filter row may combine legs+glutes as “Chân · mông”. */
export const SECTION_MUSCLE_KEYS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'] as const;
const MUSCLE_SET = new Set<string>(SECTION_MUSCLE_KEYS);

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

/** Muscle keys a workout card may tick: the parent group's muscles, or all seven for a special/custom group. */
export function sectionMuscleTicks(sectionMuscles: string[]): string[] {
  const keys = canonicalMuscles(sectionMuscles);
  if (keys.length && keys.every(key => MUSCLE_SET.has(key))) {
    const allowed = new Set(keys);
    if (allowed.has('legs')) allowed.add('glutes');
    if (allowed.has('glutes')) allowed.add('legs');
    return SECTION_MUSCLE_KEYS.filter(key => allowed.has(key));
  }
  return [...SECTION_MUSCLE_KEYS];
}

/** Hide Sửa bài ticks when the parent group is already a single muscle. Special types still show all seven. */
export function showWorkoutMusclePicker(sectionMuscles: string[]): boolean {
  const keys = canonicalMuscles(sectionMuscles).filter(key => MUSCLE_SET.has(key));
  return keys.length !== 1;
}

/** Drop keys the parent group no longer allows. Caps at 3. */
export function sanitizeWorkoutMuscles(sectionMuscles: string[], workoutMuscles: string[]): string[] {
  const allowed = new Set(sectionMuscleTicks(sectionMuscles));
  return canonicalMuscles(workoutMuscles).filter(key => allowed.has(key)).slice(0, 3);
}
