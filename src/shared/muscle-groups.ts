// Muscle → body-area group used by workout cards, swaps, the library and the CMS.
export type MuscleGroup = 'arms' | 'core' | 'legs' | 'chest' | 'back' | 'shoulders';
export const MUSCLE_GROUP: Record<string, MuscleGroup> = {
  biceps: 'arms', triceps: 'arms', forearm: 'arms', abs: 'core', obliques: 'core', quadriceps: 'legs', gluteal: 'legs', hamstring: 'legs', calves: 'legs',
  chest: 'chest', 'upper-back': 'back', 'lower-back': 'back', 'back-deltoids': 'shoulders', 'front-deltoids': 'shoulders',
};
/** The main group (from the main muscle). Coverage rules ("an upper card has a chest move") count this one only. */
export const groupOf = (e: { primaryMuscles?: string[] }) => (e.primaryMuscles ?? []).map(m => MUSCLE_GROUP[m]).find(Boolean) ?? null;
/** Every group the move works: main first, then the CMS "secondary muscle" groups (owner request 2026-12-04:
 *  one move can appear in several groups/cards; moves whose MAIN group matches are still preferred). */
export const groupsOf = (e: { primaryMuscles?: string[] }) => [...new Set((e.primaryMuscles ?? []).map(m => MUSCLE_GROUP[m]).filter((g): g is MuscleGroup => !!g))];
