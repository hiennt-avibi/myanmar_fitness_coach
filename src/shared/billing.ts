// Packages, features and credits (Mytel proposal + owner rules). Shared by server, app and CMS.
// Two separate levers, both set in the CMS:
//  1. Features (package benefits): a feature the CMS marks "limited by package" is available only in packages that tick it;
//     a feature that is not limited is open to everyone.
//  2. Credits: only AI actions that cost real money spend credits; the cost of each action is set in the CMS (0 = free).
// While "free mode" is on (the default) every feature is open and nothing is spent. Myanmar voice guidance is never gated.
export const FEATURES = ['ai_coach', 'ai_plan', 'progress_review', 'progress_charts', 'workout_groups', 'workout_options', 'custom_workout', 'meal_ai', 'full_library'] as const;
/** Exercise tag set in the CMS: a Premium move needs the full_library feature (when that feature is limited by package). */
export const PREMIUM_TAG = 'premium';
export const isPremiumMove = (e: { tags?: unknown }) => Array.isArray(e.tags) && (e.tags as unknown[]).includes(PREMIUM_TAG);
export type FeatureKey = typeof FEATURES[number];
/** AI actions that can spend credits (cost per action is a CMS setting). */
export const CREDIT_ACTIONS = ['ai_coach', 'ai_plan', 'progress_review', 'meal_photo', 'food_parse', 'sets_parse', 'workout_pick'] as const;
export type CreditAction = typeof CREDIT_ACTIONS[number];
export const DEFAULT_COSTS: Record<CreditAction, number> = { ai_coach: 1, ai_plan: 1, progress_review: 1, meal_photo: 1, food_parse: 1, sets_parse: 0, workout_pick: 0 };
/** The feature an AI action belongs to (its package benefit), or null when it only needs credits. */
export const ACTION_FEATURE: Record<CreditAction, FeatureKey | null> = { ai_coach: 'ai_coach', ai_plan: 'ai_plan', progress_review: 'progress_review', meal_photo: 'meal_ai', food_parse: 'meal_ai', sets_parse: null, workout_pick: 'workout_groups' };
// "Workouts for you" groups that stay open when workout_groups is limited and not in the user's package.
export const FREE_FOCUS = ['all'];

export type PackageKind = 'free' | 'subscription' | 'topup';
export type BillingPackageView = { id: string; code: string; kind: PackageKind; nameEn: string; nameMy: string; taglineEn: string; taglineMy: string; price: number; currency: string; durationDays: number; credits: number; planMoves: number; features: FeatureKey[]; autoRenew: boolean; recommended: boolean };
export type Credits = { free: number; freeDaily: number; package: number; topup: number; total: number };
export type BillingView = {
  prize: { enabled: boolean; pool: number; currency: string };
  freeMode: boolean; demoPurchase: boolean; packageId: string | null; packageUntil: string | null; credits: Credits; costs: Record<CreditAction, number>;
  gated: FeatureKey[]; features: FeatureKey[]; locked: FeatureKey[]; packages: BillingPackageView[];
};

/** App-side mirror of the server check; the server always re-checks. */
export const isLocked = (b: BillingView | null | undefined, key: FeatureKey) => !!b && b.locked.includes(key);
export const outOfCredits = (b: BillingView | null | undefined, action: CreditAction) => !!b && !b.freeMode && b.costs[action] > 0 && b.credits.total < b.costs[action];

/** Public CMS catalogue only; never includes account, wallet, usage or expiry. */
export type PublicBillingView = Pick<BillingView, 'prize' | 'freeMode' | 'demoPurchase' | 'costs' | 'gated' | 'packages'>;
