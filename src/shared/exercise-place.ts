// Explicit product collection: 24 supplied clips, not a guess based on equipment.
export const HOME_VIDEO_IDS = [
  'dataset-1373', 'dataset-0276', 'dataset-3013', 'dataset-0662', 'curated-squat',
  'curated-plank', 'curated-bird-dog', 'curated-knee-push', 'vid-arm-circles',
  'vid-bicycle-crunch', 'vid-butt-kicks', 'vid-high-knees', 'vid-jumping-jacks',
  'vid-mountain-climbers', 'vid-reverse-lunge', 'vid-reverse-crunch',
  'vid-shadow-boxing', 'vid-knee-to-elbow', 'vid-sumo-squat',
  'vid-front-kicks', 'vid-heel-digs', 'vid-side-steps', 'vid-side-crunch', 'vid-v-step',
  'vid-cross-jacks', 'vid-fast-feet', 'vid-forearm-plank', 'vid-half-squat-arm-swing', 'vid-jogging-in-place',
  'vid-knee-lift-kick', 'vid-knee-lift-arm-pull', 'vid-lateral-shuffle', 'vid-power-march',
  'vid-standing-bicycle-crunch', 'vid-toe-touches', 'vid-step-jacks',
] as const;
const homeIds = new Set<string>(HOME_VIDEO_IDS);
export type PlaceExercise = { id?: string; equipment: string[]; videoUrl?: string | null; tags?: unknown; cmsManaged?: boolean };
const tagged = (e: PlaceExercise, tag: string) => Array.isArray(e.tags) && e.tags.includes(tag);
export const GYM_EQUIPMENT = ['machine', 'cable', 'barbell', 'dumbbell', 'bench', 'band'];
export function isHomeExercise(e: PlaceExercise) { return !!e.id && (homeIds.has(e.id) || tagged(e,'catalog:home')) && e.equipment.every(x => x === 'body weight'); }
export function isGymExercise(e: PlaceExercise) { return e.id !== 'curated-step-up' && !isHomeExercise(e) && (tagged(e,'catalog:gym') || e.equipment.some(x => GYM_EQUIPMENT.includes(x))); }
export function availableAt(e: PlaceExercise, location: 'home' | 'gym') { return location === 'home' ? isHomeExercise(e) : isGymExercise(e); }
export function placeOf(e: PlaceExercise): 'home' | 'gym' { return isGymExercise(e) ? 'gym' : 'home'; }
export function hasCollectionVideo(e: PlaceExercise) {
  if (e.cmsManaged) return !!e.videoUrl && (isHomeExercise(e) || isGymExercise(e));
  return !!e.videoUrl && (isHomeExercise(e) ? /^\/media\/video\/(?:vid-[\w-]+|[\w-]+-owner)\.mp4$/.test(e.videoUrl) : isGymExercise(e) && /\.mp4$/.test(e.videoUrl));
}
