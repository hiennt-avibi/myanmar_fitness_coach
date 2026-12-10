// Shared, deterministic programme logic (client + server): muscle groups, training splits,
// a weekly plan built only from existing exercises, and general nutrition guidance.
// Nothing here is medical advice; numbers are common evidence-based ranges for healthy adults.
import { doseFor, type Level } from './dose';
import { availableAt } from './exercise-place';
import { MUSCLE_GROUP } from './muscle-groups';
export { availableAt } from './exercise-place';

export type ProgramExercise = { selectionRank?: number; id: string; videoUrl?: string | null; primaryMuscles?: string[]; secondaryMuscles?: string[]; equipment: string[]; difficulty: string; tags?: string[]; tracking?: string; guidance?: { home?: unknown[]; perSide?: boolean } };
export const MUSCLE_GROUPS = {
  chest: ['chest'],
  back: ['upper-back', 'lower-back', 'trapezius'],
  shoulders: ['front-deltoids', 'back-deltoids'],
  arms: ['biceps', 'triceps', 'forearm'],
  legs: ['quadriceps', 'hamstring', 'gluteal', 'calves', 'adductor', 'abductors', 'left-soleus', 'right-soleus'],
  core: ['abs', 'obliques'],
} as const;
export type MuscleGroup = keyof typeof MUSCLE_GROUPS;
// Muscles commonly trained together in one session.
export const SPLITS = {
  push: ['chest', 'front-deltoids', 'triceps'],
  pull: ['upper-back', 'back-deltoids', 'biceps', 'trapezius', 'forearm'],
  legs: ['quadriceps', 'hamstring', 'gluteal', 'calves', 'adductor', 'abductors'],
  core: ['abs', 'obliques', 'lower-back'],
} as const;
// Focused sessions for the home "Workouts for you" banners (not used by the weekly programme).
export type Split = keyof typeof SPLITS | 'full' | 'upper' | 'lower' | 'chest_focus' | 'back_focus' | 'arms' | 'upper_core' | 'shoulders';
const SPLIT_MUSCLES: Record<Split, readonly string[]> = { ...SPLITS, full: [...SPLITS.push, ...SPLITS.pull, ...SPLITS.legs, ...SPLITS.core], upper: [...SPLITS.push, ...SPLITS.pull], lower: [...SPLITS.legs, ...SPLITS.core],
  chest_focus: ['chest'], back_focus: ['upper-back', 'lower-back', 'trapezius', 'back-deltoids'], arms: ['biceps', 'triceps', 'forearm'], shoulders: ['front-deltoids', 'back-deltoids'],
  upper_core: ['chest', 'front-deltoids', 'back-deltoids', 'triceps', 'abs', 'obliques', 'lower-back'] };
// Body area of the muscle-named cards (secondary-muscle matching is by area, not by single muscle).
const CARD_GROUPS: Partial<Record<Split, readonly string[]>> = { chest_focus: ['chest'], back_focus: ['back'], arms: ['arms'], shoulders: ['shoulders'] };
// One-muscle sessions repeat a pattern on purpose (bench + incline + machine press); mixed sessions vary patterns.
const FOCUSED = new Set<Split>(['chest_focus', 'back_focus', 'arms', 'shoulders']);
const rank: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const isPrep = (e: ProgramExercise) => (e.tags ?? []).some(t => t === 'warmup' || t === 'cooldown');
export function exercisesFor(muscles: readonly string[], library: ProgramExercise[], location?: 'home' | 'gym') {
  return library.filter(e => !isPrep(e) && (e.primaryMuscles ?? []).some(m => muscles.includes(m)) && (!location || availableAt(e, location)))
    .sort((a, b) => (rank[a.difficulty] ?? 1) - (rank[b.difficulty] ?? 1) || (b.secondaryMuscles?.length ?? 0) - (a.secondaryMuscles?.length ?? 0) || a.id.localeCompare(b.id));
}
// Pick up to `max` exercises that cover as many different target muscles as possible (compound first), at or below the user level.
export function pickSession(split: Split, library: ProgramExercise[], location: 'home' | 'gym', level: Level, max = 5, priorityMuscles: readonly string[] = [], strict = false) {
  const targets = SPLIT_MUSCLES[split];
  // strict ("Workouts for you" banners named by muscle): a move counts when its MAIN muscle is a target, or (owner request
  // 2026-12-04) when one of its CMS secondary muscles belongs to the card's body area, so one move can serve several cards.
  // Area-level matching keeps a lateral raise (front + rear delts = shoulders) out of the back card. Main matches go first.
  const cardGroups: readonly string[] = CARD_GROUPS[split] ?? [...new Set(targets.map(m => MUSCLE_GROUP[m]).filter(Boolean))];
  const mainHit = (e: ProgramExercise) => targets.includes((e.primaryMuscles ?? [])[0] ?? '');
  const strictOk = (e: ProgramExercise) => mainHit(e) || (e.primaryMuscles ?? []).slice(1).some(m => cardGroups.includes(MUSCLE_GROUP[m] ?? ''));
  const pool = exercisesFor(targets, library, location).filter(e => (rank[e.difficulty] ?? 1) <= rank[level] && (!strict || strictOk(e)))
    .sort((a, b) => (b.primaryMuscles?.length ?? 0) + (b.secondaryMuscles?.length ?? 0) * 0.5 - ((a.primaryMuscles?.length ?? 0) + (a.secondaryMuscles?.length ?? 0) * 0.5)
      || Number(location === 'gym') * (Number(b.equipment.some(q => q !== 'body weight')) - Number(a.equipment.some(q => q !== 'body weight'))) || (a.selectionRank??0)-(b.selectionRank??0) || a.id.localeCompare(b.id));
  const chosen: ProgramExercise[] = [], covered = new Set<string>(), patterns = new Set<string>();
  // ACSM 2009: multi-joint before single-joint. A known movement pattern (e.g. two leg-curl machines) is used once
  // while another pattern is still available; unknown patterns ('other') are never treated as duplicates.
  const pat = (e: ProgramExercise) => patternOf(e as ProgramExercise & { canonicalId?: string | null });
  const fresh = (e: ProgramExercise) => FOCUSED.has(split) || (b => b === 'other' || !patterns.has(b))(pat(e));
  const multi = (e: ProgramExercise) => Number(pat(e) !== 'other' && !ISOLATION.has(pat(e)));
  const newMuscles = (e: ProgramExercise) => (e.primaryMuscles ?? []).filter(m => targets.includes(m) && !covered.has(m)).length;
  while (chosen.length < max) {
    const next = pool.filter(e => !chosen.includes(e)).sort((a, b) => Number(fresh(b)) - Number(fresh(a))
      || (strict ? Number(mainHit(b)) - Number(mainHit(a)) : 0)
      || Number(newMuscles(b) > 0 || !!multi(b)) - Number(newMuscles(a) > 0 || !!multi(a))
      || (b.primaryMuscles ?? []).filter(m => priorityMuscles.includes(m)).length - (a.primaryMuscles ?? []).filter(m => priorityMuscles.includes(m)).length
      // variety (owner check 2026-12-03): among moves that pass the quality tiers above (new pattern, adds a target muscle
      // or is multi-joint, priority muscles, multi-joint first), "adds any new muscle" is a yes/no, not a count — counting
      // made the same few multi-muscle moves win every day, so the daily/weekly rotation (selectionRank) never applied
      || multi(b) - multi(a) || Number(newMuscles(b) > 0) - Number(newMuscles(a) > 0) || (a.selectionRank??0)-(b.selectionRank??0))[0];
    // gym: stop rather than add a second machine of the same pattern (fill adds sets instead); home circuits keep variety
    if (!next || (location === 'gym' && !fresh(next) && chosen.length >= 3)) break;
    chosen.push(next); (next.primaryMuscles ?? []).forEach(m => covered.add(m)); patterns.add(pat(next));
  }
  return chosen.map(e => ({ exercise: e, dose: doseFor({ tracking: e.tracking, equipment: e.equipment, tags: e.tags }, level, !!e.guidance?.perSide) }));
}
// Weekly rotation by training days per week (rest days in between are healthy, never "missed").
export function weeklySplits(days: number): Split[] {
  const table: Record<number, Split[]> = { 1: ['full'], 2: ['upper', 'lower'], 3: ['push', 'pull', 'legs'], 4: ['push', 'pull', 'legs', 'core'], 5: ['push', 'pull', 'legs', 'upper', 'lower'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] };
  return table[Math.max(1, Math.min(6, days))];
}
export function weeklyPlan(weekdays: number[], daysPerWeek: number) {
  const days = (weekdays.length ? [...weekdays].sort((a, b) => a - b) : [0, 2, 4, 1, 3, 5].slice(0, daysPerWeek).sort((a, b) => a - b));
  const splits = weeklySplits(days.length);
  return Array.from({ length: 7 }, (_, weekday) => { const i = days.indexOf(weekday); return { weekday, split: i >= 0 ? splits[i % splits.length] : null }; });
}

// General nutrition guidance from body weight and goal (healthy adults). Not a diet prescription.
export type Goal = 'general_fitness' | 'build_strength' | 'build_muscle' | 'improve_endurance';
export function nutritionGuidance(weightKg: number | null, goal: Goal, weightGoal = 'maintain') {
  const protein = { general_fitness: [1.2, 1.6], build_strength: [1.6, 2.0], build_muscle: [1.6, 2.2], improve_endurance: [1.2, 1.6] }[goal] ?? [1.2, 1.6];
  return {
    goal, weightKg, weightGoal,
    proteinG: weightKg ? [Math.round(weightKg * protein[0]), Math.round(weightKg * protein[1])] : null,
    proteinPerKg: protein,
    waterL: weightKg ? [Math.round(weightKg * 0.03 * 10) / 10, Math.round(weightKg * 0.035 * 10) / 10] : null,
    energy: weightGoal === 'lose' ? 'small_deficit' : goal === 'build_muscle' ? 'small_surplus' : goal === 'improve_endurance' ? 'carbs_around_training' : 'maintenance',
  };
}

// ---------- Exercise recommendations (evidence-informed, deterministic) ----------
// Movement pattern per canonical exercise (similar in spirit to the force/mechanic fields of open exercise datasets).
export const PATTERN: Record<string, string> = {
  'barbell-reverse-lunge': 'lunge', 'cable-face-pull': 'rear-delt', 'bench-hop': 'plyo', 'standing-calf-raise': 'calf', 'dead-bug': 'core-anti-ext',
  'dumbbell-bench-press': 'push-h', 'dumbbell-bent-over-row': 'pull-h', 'dumbbell-biceps-curl': 'biceps', 'forward-lunge': 'lunge', 'glute-bridge': 'hinge',
  'push-up': 'push-h', 'walking-lunge': 'lunge', 'bodyweight-squat': 'squat', 'barbell-back-squat': 'squat', 'forearm-plank': 'core-anti-ext',
  'high-plank':'core-anti-ext', 'side-plank': 'core-anti-lat', 'bird-dog': 'core-anti-rot', 'wall-push-up': 'push-h', 'knee-push-up': 'push-h', 'dumbbell-shoulder-press': 'push-v',
  'dumbbell-lateral-raise': 'shoulder-iso', 'band-row': 'pull-h', 'bodyweight-hip-hinge': 'hinge', 'low-step-up': 'lunge', 'seated-knee-lift': 'core-flex',
  'wall-sit': 'squat', 'heel-raise-balance': 'calf', 'lat-pulldown': 'pull-v', 'seated-cable-row': 'pull-h', 'triceps-pushdown': 'triceps',
  'pec-deck': 'chest-iso', 'machine-chest-press': 'push-h', 'leg-press': 'squat', 'leg-extension': 'quad-iso', 'seated-leg-curl': 'ham-iso',
  'barbell-bench-press': 'push-h', 'barbell-deadlift': 'hinge', 'romanian-deadlift': 'hinge', 'barbell-bent-over-row': 'pull-h', 'cable-crossover': 'chest-iso',
  crunch: 'core-flex', superman: 'back-ext',
  // owner video additions (2026-11-13)
  'bicycle-crunch': 'core-flex', 'reverse-crunch': 'core-flex', 'high-knees': 'plyo', 'mountain-climbers': 'plyo', 'reverse-lunge': 'lunge', 'sumo-squat': 'squat', 'dumbbell-hammer-curl': 'biceps', 'bench-dip': 'triceps',
  // gym-beginner additions
  'hip-adduction-machine': 'quad-iso', 'machine-shoulder-press': 'push-v', 'assisted-pull-up-machine': 'pull-v', 'lying-leg-curl': 'ham-iso',
  'smith-machine-squat': 'squat', 'hack-squat-machine': 'squat', 'seated-calf-raise-machine': 'calf', 'cable-biceps-curl': 'biceps',
  'incline-dumbbell-press': 'push-h', 'dumbbell-triceps-kickback': 'triceps', 'overhead-dumbbell-triceps-extension': 'triceps', 'barbell-hip-thrust': 'hinge',
  'pull-up': 'pull-v', 'bent-over-rear-delt-raise': 'rear-delt', 'barbell-biceps-curl': 'biceps',
};
export const ISOLATION = new Set(['biceps', 'triceps', 'chest-iso', 'shoulder-iso', 'quad-iso', 'ham-iso', 'calf', 'rear-delt']);
// pattern -> complementary patterns + reason. Basis: ACSM 2009 progression position stand (multi-joint before single-joint,
// balanced agonist/antagonist training), WHO 2020 (all major muscle groups), core training literature (anti-extension/-lateral/-rotation).
const COMPLEMENT: Record<string, [string, string][]> = {
  'push-h': [['pull-h', 'BALANCE_ANTAGONIST'], ['triceps', 'SYNERGIST_FINISHER'], ['core-anti-ext', 'CORE_SUPPORT']],
  'push-v': [['pull-v', 'BALANCE_ANTAGONIST'], ['shoulder-iso', 'SAME_REGION_ISOLATION'], ['triceps', 'SYNERGIST_FINISHER']],
  'pull-h': [['push-h', 'BALANCE_ANTAGONIST'], ['pull-v', 'OTHER_ANGLE'], ['biceps', 'SYNERGIST_FINISHER'], ['rear-delt', 'POSTURE']],
  'pull-v': [['push-v', 'BALANCE_ANTAGONIST'], ['pull-h', 'OTHER_ANGLE'], ['biceps', 'SYNERGIST_FINISHER']],
  squat: [['hinge', 'BALANCE_ANTAGONIST'], ['lunge', 'SINGLE_LEG'], ['calf', 'SAME_REGION_ISOLATION'], ['core-anti-ext', 'CORE_SUPPORT']],
  hinge: [['squat', 'BALANCE_ANTAGONIST'], ['ham-iso', 'SAME_REGION_ISOLATION'], ['core-anti-ext', 'CORE_SUPPORT']],
  lunge: [['hinge', 'BALANCE_ANTAGONIST'], ['squat', 'COMPOUND_FIRST'], ['core-anti-lat', 'CORE_SUPPORT']],
  'quad-iso': [['ham-iso', 'BALANCE_ANTAGONIST'], ['squat', 'COMPOUND_FIRST']],
  'ham-iso': [['quad-iso', 'BALANCE_ANTAGONIST'], ['hinge', 'COMPOUND_FIRST']],
  'chest-iso': [['push-h', 'COMPOUND_FIRST'], ['pull-h', 'BALANCE_ANTAGONIST']],
  'shoulder-iso': [['push-v', 'COMPOUND_FIRST'], ['rear-delt', 'POSTURE']],
  'rear-delt': [['pull-h', 'COMPOUND_FIRST'], ['push-h', 'BALANCE_ANTAGONIST']],
  biceps: [['pull-v', 'COMPOUND_FIRST'], ['triceps', 'BALANCE_ANTAGONIST']],
  triceps: [['push-h', 'COMPOUND_FIRST'], ['biceps', 'BALANCE_ANTAGONIST']],
  'core-anti-ext': [['core-anti-lat', 'CORE_VARIETY'], ['core-anti-rot', 'CORE_VARIETY'], ['back-ext', 'BALANCE_ANTAGONIST']],
  'core-anti-lat': [['core-anti-ext', 'CORE_VARIETY'], ['core-anti-rot', 'CORE_VARIETY']],
  'core-anti-rot': [['core-anti-ext', 'CORE_VARIETY'], ['core-anti-lat', 'CORE_VARIETY']],
  'core-flex': [['back-ext', 'BALANCE_ANTAGONIST'], ['core-anti-ext', 'CORE_VARIETY']],
  'back-ext': [['core-flex', 'BALANCE_ANTAGONIST'], ['hinge', 'COMPOUND_FIRST']],
  calf: [['squat', 'COMPOUND_FIRST'], ['lunge', 'SINGLE_LEG']],
  plyo: [['squat', 'COMPOUND_FIRST'], ['hinge', 'BALANCE_ANTAGONIST']],
};
export type Recommendation = { id: string; reason: string };
export function patternOf(e: { canonicalId?: string | null; id: string }) { return PATTERN[e.canonicalId ?? ''] ?? PATTERN[e.id] ?? 'other'; }
export function recommendFor<T extends ProgramExercise & { canonicalId?: string | null }>(exercise: T, library: T[], location: 'home' | 'gym', level: Level) {
  const pattern = patternOf(exercise);
  const usable = library.filter(e => e.id !== exercise.id && !isPrep(e) && availableAt(e, location) && (rank[e.difficulty] ?? 1) <= rank[level]);
  const primary = exercise.primaryMuscles ?? [];
  const compound = (e: T) => !ISOLATION.has(patternOf(e));
  const score = (e: T) => (compound(e) ? 2 : 0) + (patternOf(e) !== pattern ? 1 : 0) + (e.secondaryMuscles?.length ?? 0) * 0.1;
  const sameMuscle: Recommendation[] = usable.filter(e => (e.primaryMuscles ?? []).some(m => primary.includes(m)))
    .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id)).slice(0, 3)
    .map(e => ({ id: e.id, reason: patternOf(e) !== pattern ? (compound(e) ? 'OTHER_ANGLE' : 'SAME_REGION_ISOLATION') : 'SAME_PATTERN_VARIATION' }));
  const taken = new Set(sameMuscle.map(r => r.id));
  const complementary: Recommendation[] = [];
  for (const [p, reason] of COMPLEMENT[pattern] ?? []) {
    const pick = usable.filter(e => patternOf(e) === p && !taken.has(e.id)).sort((a, b) => (rank[b.difficulty] ?? 1) - (rank[a.difficulty] ?? 1) || a.id.localeCompare(b.id))[0];
    if (pick) { complementary.push({ id: pick.id, reason }); taken.add(pick.id); }
  }
  return { pattern, compound: compound(exercise), sameMuscle, complementary: complementary.slice(0, 4) };
}
export const EVIDENCE = [
  'ACSM Position Stand: Progression Models in Resistance Training for Healthy Adults (Medicine & Science in Sports & Exercise, 2009).',
  'WHO Guidelines on Physical Activity and Sedentary Behaviour (2020): muscle-strengthening activity for all major muscle groups on 2 or more days a week.',
  'Schoenfeld, Ogborn & Krieger (2017), Journal of Sports Sciences: dose-response of weekly resistance-training volume and muscle growth.',
  'Reviews on exercise variation (e.g. Kassiano et al., 2022): using more than one exercise per muscle can develop it more completely.',
] as const;
export const NUTRITION_EVIDENCE = [
  'International Society of Sports Nutrition position stand: protein and exercise (Jäger et al., 2017): 1.4–2.0 g/kg/day for active people.',
  'Morton et al. (2018), British Journal of Sports Medicine meta-analysis: gains from extra protein level off around 1.6 g/kg/day.',
  'ACSM, Academy of Nutrition and Dietetics & Dietitians of Canada joint position: Nutrition and Athletic Performance (2016).',
  'WHO Healthy diet fact sheet: at least 400 g of fruit and vegetables a day, free sugars below 10% of energy, salt below 5 g a day.',
  'EFSA (2010) adequate total water intake: about 2.0 L/day for women and 2.5 L/day for men, from drinks and food.',
] as const;
