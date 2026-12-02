import type { View } from './app-context';
export function isMember(user: { isAnonymous?: boolean | null } | null | undefined) {
  return !!user && user.isAnonymous !== true;
}
export const MEMBER_DESTINATIONS: readonly View[] = ['myplan', 'discover', 'journey', 'me', 'profile', 'inbox', 'exercises', 'plans', 'coach', 'water', 'target', 'train', 'progress', 'achievements', 'credits', 'workout'];
export const SIGN_IN_DESTINATION = 'mf-after-signin';
export function needsOnboarding(profile: { onboarded: boolean } | null | undefined) {
  return profile?.onboarded !== true;
}
