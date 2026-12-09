// "Workouts for you" categories (DESIGN.md section 7), shared by Today (rail) and Workouts (sections by body area).
// Combined groups (push / pull) and every single muscle group; each title names the muscles worked.
// Gym has machines/cables for every group. Home is body weight only: there are no pulling, arm or shoulder strength
// moves without equipment yet (owner will film them): home offers chest + shoulders + core, legs, core and cardio.
// The moves inside change every day and moves done lately come later (server quick-plan).
export type Area = 'stretch' | 'full' | 'upper' | 'lower' | 'core' | 'cardio';
export type Banner = { key: 'stretch' | 'all' | 'push' | 'pull' | 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'cardio' | 'upperCore'; img: string; focus: string; minutes: number; pos: string; area: Area; title?: { en: string; my: string } };
const B = '/images/banners/', P = '/images/poster/'; // poster/: owner-supplied artwork (2026-12-03)
/** Stretching (owner 2026-12-04): first card everywhere; its moves are the CMS "Giãn cơ" videos the package opens. */
export const STRETCH_BANNER: Banner = { key: 'stretch', img: P + 'home.webp', focus: 'stretch', minutes: 10, pos: '50% 40%', area: 'stretch' };
export const GYM_BANNERS: Banner[] = [
  STRETCH_BANNER,
  { key: 'push', img: P + 'arms.webp', focus: 'push', minutes: 20, pos: '70% 40%', area: 'upper' },
  { key: 'pull', img: B + 'pull.webp', focus: 'pull', minutes: 20, pos: '60% 40%', area: 'upper' },
  { key: 'chest', img: B + 'chest.webp', focus: 'chest', minutes: 15, pos: '45% 40%', area: 'upper' },
  { key: 'back', img: B + 'upper.webp', focus: 'back', minutes: 15, pos: '50% 30%', area: 'upper' },
  { key: 'shoulders', img: B + 'push.webp', focus: 'shoulders', minutes: 15, pos: '62% 30%', area: 'upper' },
  { key: 'arms', img: P + 'arms.webp', focus: 'arms', minutes: 15, pos: '70% 40%', area: 'upper' },
  { key: 'legs', img: P + 'legs.webp', focus: 'legs', minutes: 20, pos: '50% 55%', area: 'lower' },
  { key: 'core', img: P + 'core.webp', focus: 'core', minutes: 15, pos: '50% 45%', area: 'core' },
  { key: 'cardio', img: P + 'cardio.webp', focus: 'cardio', minutes: 15, pos: '50% 40%', area: 'cardio' },
  { key: 'all', img: P + 'full-body.webp', focus: 'all', minutes: 20, pos: '60% 45%', area: 'full' },
];
export const HOME_BANNERS: Banner[] = [
  STRETCH_BANNER,
  { key: 'upperCore', img: P + 'arms.webp', focus: 'upperCore', minutes: 15, pos: '70% 40%', area: 'upper' },
  { key: 'legs', img: P + 'legs.webp', focus: 'legs', minutes: 15, pos: '50% 55%', area: 'lower' },
  { key: 'core', img: P + 'core.webp', focus: 'core', minutes: 15, pos: '50% 45%', area: 'core' },
  { key: 'cardio', img: P + 'cardio.webp', focus: 'cardio', minutes: 15, pos: '50% 40%', area: 'cardio' },
  { key: 'all', img: P + 'full-body.webp', focus: 'all', minutes: 20, pos: '60% 45%', area: 'full' },
];
export const bannersFor = (place: 'home' | 'gym') => (place === 'gym' ? GYM_BANNERS : HOME_BANNERS);
/** Today shows five cards only (owner request 2026-12-03): the Workouts tab keeps every group. */
const TODAY_GYM: Banner['key'][] = ['stretch', 'push', 'legs', 'core', 'cardio', 'all'];
export const todayBanners = (place: 'home' | 'gym') => (place === 'gym' ? GYM_BANNERS.filter(b => TODAY_GYM.includes(b.key)) : HOME_BANNERS);
export const AREAS: Area[] = ['stretch', 'full', 'upper', 'lower', 'core', 'cardio'];
const AREA_BY_FOCUS: Record<string, Area> = {
  stretch: 'stretch', all: 'full', upper: 'upper', upperCore: 'upper', push: 'upper', pull: 'upper',
  chest: 'upper', back: 'upper', shoulders: 'upper', arms: 'upper', legs: 'lower', glutes: 'lower',
  core: 'core', abs: 'core', cardio: 'cardio',
};
export function areaForFocus(focus: string): Area { return AREA_BY_FOCUS[focus] ?? 'full'; }
/** Card title from the collection when it has one, otherwise the existing banner copy. */
export function bannerLabel(b: { key: string; title?: { en: string; my: string } }, lang: 'en' | 'my', names: object) {
  const fromCard = b.title?.[lang]?.trim();
  if (fromCard) return fromCard;
  return (names as Record<string, string>)[b.key] ?? '';
}
