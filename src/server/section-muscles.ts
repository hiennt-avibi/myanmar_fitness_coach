import { canonicalMuscles, sanitizeWorkoutMuscles, SECTION_MUSCLE_KEYS } from '@/shared/section-muscle-keys';
import { ApiError } from './validation';
import { GROUP_FOCUS, publishedGroupSlug } from './catalog-groups';

/** Built-in muscle keys a section can tick. Same groups as the video library. */
export const MUSCLE_KEYS = SECTION_MUSCLE_KEYS;
export { canonicalMuscles };
/** Special focuses that stand alone (not mixed with muscle ticks). */
export const SPECIAL_KEYS = ['all', 'warmup', 'stretch', 'cardio'] as const;
const COMBO: Record<string, readonly string[]> = {
  upperCore: ['chest', 'shoulders', 'core'],
  push: ['chest', 'shoulders', 'arms'],
  pull: ['back', 'arms'],
};

const MUSCLE_SET = new Set<string>(MUSCLE_KEYS);
const SPECIAL_SET = new Set<string>(SPECIAL_KEYS);

function sameSet(a: string[], b: readonly string[]) {
  return a.length === b.length && a.every(key => b.includes(key));
}

/** Map a stored focus string to the muscles array used by the CMS. Idempotent for already-mapped values. */
export function musclesFromFocus(focus: string | null | undefined): string[] {
  const value = focus?.trim() || '';
  if (!value) return [];
  if (value.startsWith('multi:')) {
    return [...new Set(value.slice('multi:'.length).split(',').map(part => part.trim()).filter(Boolean))];
  }
  if (COMBO[value]) return [...COMBO[value]];
  if (MUSCLE_SET.has(value) || SPECIAL_SET.has(value) || GROUP_FOCUS.test(value)) return [value];
  return [value];
}

/** Derive the focus the app uses for auto workouts from a muscles list. */
export function focusFromMuscles(muscles: string[]): string {
  const keys = [...new Set(muscles.map(key => key.trim()).filter(Boolean))];
  if (!keys.length) throw new ApiError(400, 'FOCUS_REQUIRED');
  if (keys.length === 1) return keys[0];
  for (const [focus, parts] of Object.entries(COMBO)) {
    if (sameSet(keys, parts)) return focus;
  }
  return `multi:${keys.join(',')}`;
}

export function parseMuscles(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string').map(item => item.trim()).filter(Boolean);
}

/** Auto-card focus from optional workout muscle ticks; empty ticks keep the parent group. */
export function workoutFocusFromMuscles(mode: string, sectionFocus: string, sectionMuscles: unknown, workoutMuscles: unknown): string {
  if (mode !== 'auto') return sectionFocus;
  const parent = canonicalMuscles(parseMuscles(sectionMuscles));
  const allowedParent = parent.length ? parent : canonicalMuscles(musclesFromFocus(sectionFocus));
  const keys = sanitizeWorkoutMuscles(allowedParent, parseMuscles(workoutMuscles));
  return keys.length ? focusFromMuscles(keys) : sectionFocus;
}

/** Validate 1–5 unique keys. Special focuses must stand alone. Custom groups must be published. */
export async function assertMuscles(muscles: string[]) {
  if (muscles.length < 1 || muscles.length > 5) throw new ApiError(400, 'INVALID_INPUT');
  if (new Set(muscles).size !== muscles.length) throw new ApiError(400, 'INVALID_INPUT');
  const special = muscles.filter(key => SPECIAL_SET.has(key));
  if (special.length && muscles.length !== 1) throw new ApiError(400, 'INVALID_INPUT');
  for (const key of muscles) {
    if (MUSCLE_SET.has(key) || SPECIAL_SET.has(key)) continue;
    if (GROUP_FOCUS.test(key)) {
      if (!await publishedGroupSlug(key.slice('group:'.length))) throw new ApiError(400, 'FOCUS_UNKNOWN');
      continue;
    }
    throw new ApiError(400, 'FOCUS_UNKNOWN');
  }
}

/** Accept classic focuses, group:<slug>, and multi:a,b,… */
export async function assertFocus(focus: string) {
  if (focus.startsWith('multi:')) {
    await assertMuscles(musclesFromFocus(focus));
    return;
  }
  if (MUSCLE_SET.has(focus) || SPECIAL_SET.has(focus) || focus === 'upper' || focus === 'upperCore' || focus === 'push' || focus === 'pull') return;
  if (GROUP_FOCUS.test(focus)) {
    if (!await publishedGroupSlug(focus.slice('group:'.length))) throw new ApiError(400, 'FOCUS_UNKNOWN');
    return;
  }
  throw new ApiError(400, 'FOCUS_UNKNOWN');
}
