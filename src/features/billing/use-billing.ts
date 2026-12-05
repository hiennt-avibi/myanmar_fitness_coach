'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { trainingApi } from '@/shared/client';
import { isLocked, type BillingView, type FeatureKey } from '@/shared/billing';

// One shared copy of the user's plan for the whole app; refreshed when the app regains focus or the plans sheet opens.
let state: BillingView | null = null, loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
export function loadBilling(force = false) {
  if (loading && !force) return loading;
  loading = trainingApi<BillingView>('billing').then(b => { state = b; listeners.forEach(l => l()); }).catch(() => { /* keep last state; server still enforces */ }).finally(() => { loading = null; });
  return loading;
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** All billing entry points use the same full-page route. */
export const openPlans = (feature?: FeatureKey) => {
  window.location.assign(feature ? `/billing?feature=${encodeURIComponent(feature)}` : '/billing');
};

/** Shared handling of a 402/403 billing refusal: refresh, open the plans sheet, return true when it was one. */
export function billingRefusal(e: unknown, feature?: FeatureKey) {
  const code = e instanceof Error ? e.message : '';
  if (code !== 'NO_CREDITS' && code !== 'PREMIUM_REQUIRED') return false;
  void loadBilling(true); openPlans(feature); return true;
}

/** enabled=false (signed out) skips loading so the sign-in screen makes no billing request. */
/** Gym is a package benefit when the CMS limits it (owner sheet 2026-12-05): picking a locked gym opens the plans sheet. */
export const guardPlace = (gymLocked: boolean, pick: (p: 'home' | 'gym') => void) => (p: 'home' | 'gym') => { if (gymLocked && p === 'gym') openPlans('gym'); else pick(p); };

export function useBilling(enabled = true) {
  const billing = useSyncExternalStore(subscribe, () => state, () => null);
  useEffect(() => { if (!enabled) { if (state) { state = null; listeners.forEach(l => l()); } return; } if (!state) void loadBilling(true); const f = () => void loadBilling(true); window.addEventListener('focus', f); return () => window.removeEventListener('focus', f); }, [enabled]);
  return { billing, locked: (key: FeatureKey) => isLocked(billing, key) };
}
