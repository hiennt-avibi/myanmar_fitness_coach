import type { View } from './app-context';
export function isMember(user: { isAnonymous?: boolean | null } | null | undefined) {
  return !!user && user.isAnonymous !== true;
}
export const MEMBER_DESTINATIONS: readonly View[] = ['myplan', 'discover', 'journey', 'me', 'profile', 'inbox', 'exercises', 'plans', 'coach', 'water', 'target', 'train', 'progress', 'achievements', 'credits', 'workout'];
export const SIGN_IN_DESTINATION = 'mf-after-signin';
export function needsOnboarding(profile: { onboarded: boolean } | null | undefined) {
  return profile?.onboarded !== true;
}
/** Set by Sign out so the signed-out app opens the Sign-in screen instead of the guest Today (cleared once the screen is open). */
export const SIGNED_OUT_FLAG = 'mf-signed-out';
export function peekSignedOut() {
  try { const on = sessionStorage.getItem(SIGNED_OUT_FLAG) === '1'; return on; } catch { return false; }
}
export function clearSignedOut() { try { sessionStorage.removeItem(SIGNED_OUT_FLAG); } catch { /* optional */ } }
