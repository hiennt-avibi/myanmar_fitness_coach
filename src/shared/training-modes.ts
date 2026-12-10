export type TrainingPlace = 'home' | 'gym';
export type TrainingModes = { home: boolean; gym: boolean };
export const DEFAULT_TRAINING_MODES: TrainingModes = { home: true, gym: true };
export function enabledPlaces(modes: TrainingModes = DEFAULT_TRAINING_MODES): TrainingPlace[] {
  return (['home', 'gym'] as const).filter(p => modes[p]);
}
export function effectivePlace(place: TrainingPlace, modes: TrainingModes = DEFAULT_TRAINING_MODES): TrainingPlace {
  return modes[place] ? place : enabledPlaces(modes)[0] ?? 'home';
}
