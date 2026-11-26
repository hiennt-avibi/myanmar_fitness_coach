// "Workouts for you" categories (DESIGN.md section 7), shared by Today (rail) and Workouts (sections by body area).
// Combined groups (push / pull) and every single muscle group; each title names the muscles worked.
// Gym has machines/cables for every group. Home is body weight only: there are no pulling, arm or shoulder strength
// moves without equipment yet (owner will film them): home offers chest + shoulders + core, legs, core and cardio.
// The moves inside change every day and moves done lately come later (server quick-plan).
export type Area = 'full' | 'upper' | 'lower' | 'core' | 'cardio';
export type Banner = { key: 'all' | 'push' | 'pull' | 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'cardio' | 'upperCore'; img: string; focus: string; minutes: number; pos: string; area: Area };
const B = '/images/banners/';
export const GYM_BANNERS: Banner[] = [
  { key: 'all', img: B + 'fullbody.webp', focus: 'all', minutes: 20, pos: '50% 40%', area: 'full' },
  { key: 'push', img: B + 'push.webp', focus: 'push', minutes: 20, pos: '55% 40%', area: 'upper' },
  { key: 'pull', img: B + 'pull.webp', focus: 'pull', minutes: 20, pos: '60% 40%', area: 'upper' },
  { key: 'chest', img: B + 'chest.webp', focus: 'chest', minutes: 15, pos: '45% 40%', area: 'upper' },
  { key: 'back', img: B + 'upper.webp', focus: 'back', minutes: 15, pos: '50% 30%', area: 'upper' },
  { key: 'shoulders', img: B + 'push.webp', focus: 'shoulders', minutes: 15, pos: '62% 30%', area: 'upper' },
  { key: 'arms', img: B + 'arms.webp', focus: 'arms', minutes: 15, pos: '40% 35%', area: 'upper' },
  { key: 'legs', img: B + 'jump.webp', focus: 'legs', minutes: 20, pos: '82% 40%', area: 'lower' },
  { key: 'core', img: B + 'core.webp', focus: 'core', minutes: 15, pos: '62% 50%', area: 'core' },
  { key: 'cardio', img: B + 'cardio.webp', focus: 'cardio', minutes: 15, pos: '50% 35%', area: 'cardio' },
];
export const HOME_BANNERS: Banner[] = [
  { key: 'all', img: B + 'fullbody.webp', focus: 'all', minutes: 20, pos: '50% 40%', area: 'full' },
  { key: 'upperCore', img: B + 'push.webp', focus: 'upperCore', minutes: 15, pos: '55% 40%', area: 'upper' },
  { key: 'legs', img: B + 'jump.webp', focus: 'legs', minutes: 15, pos: '82% 40%', area: 'lower' },
  { key: 'core', img: B + 'core.webp', focus: 'core', minutes: 15, pos: '62% 50%', area: 'core' },
  { key: 'cardio', img: B + 'cardio.webp', focus: 'cardio', minutes: 15, pos: '50% 35%', area: 'cardio' },
];
export const bannersFor = (place: 'home' | 'gym') => (place === 'gym' ? GYM_BANNERS : HOME_BANNERS);
export const AREAS: Area[] = ['full', 'upper', 'lower', 'core', 'cardio'];
