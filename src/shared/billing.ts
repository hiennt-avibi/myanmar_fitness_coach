// Packages, features and credits (Mytel proposal + owner rules). Shared by server, app and CMS.
// Two separate levers, both set in the CMS:
//  1. Features (package benefits): a feature the CMS marks "limited by package" is available only in packages that tick it;
//     a feature that is not limited is open to everyone.
//  2. Credits: only AI actions that cost real money spend credits; the cost of each action is set in the CMS (0 = free).
// There is no free mode: AI actions always spend credits and gated features follow the package. Myanmar voice guidance is never gated.
export const FEATURES = ['ai_coach', 'ai_plan', 'progress_review', 'progress_charts', 'workout_groups', 'workout_options', 'custom_workout', 'meal_ai', 'full_library', 'full_workout', 'gym'] as const;
/** gym (owner sheet 2026-12-05): gym moves, the gym plan and New to the gym need it when the CMS limits it by package. */
/** Without full_workout (when the CMS limits it) a free workout shows this many moves and a Premium "See more" row. */
export const FREE_MOVES = 3;
/** Exercise tag set in the CMS: a Premium move needs the full_library feature (when that feature is limited by package). */
export const PREMIUM_TAG = 'premium';
export const isPremiumMove = (e: { tags?: unknown }) => Array.isArray(e.tags) && (e.tags as unknown[]).includes(PREMIUM_TAG);
export type FeatureKey = typeof FEATURES[number];
/** AI actions that can spend credits (cost per action is a CMS setting). */
export const CREDIT_ACTIONS = ['ai_coach', 'ai_plan', 'progress_review', 'meal_photo', 'food_parse', 'sets_parse', 'workout_pick'] as const;
export type CreditAction = typeof CREDIT_ACTIONS[number];
export const DEFAULT_COSTS: Record<CreditAction, number> = { ai_coach: 1, ai_plan: 1, progress_review: 1, meal_photo: 1, food_parse: 1, sets_parse: 0, workout_pick: 1 };
/** The feature an AI action belongs to (its package benefit), or null when it only needs credits. */
export const ACTION_FEATURE: Record<CreditAction, FeatureKey | null> = { ai_coach: 'ai_coach', ai_plan: 'ai_plan', progress_review: 'progress_review', meal_photo: 'meal_ai', food_parse: 'meal_ai', sets_parse: null, workout_pick: 'workout_options' };
// "Workouts for you" groups that stay open when workout_groups is limited and not in the user's package.
export const FREE_FOCUS = ['all', 'stretch']; // stretching is open to every package; the CMS sets how many videos

export type PackageKind = 'free' | 'subscription' | 'topup';
export type BillingPackageView = { id: string; code: string; kind: PackageKind; nameEn: string; nameMy: string; taglineEn: string; taglineMy: string; price: number; currency: string; durationDays: number; credits: number; planMoves: number; stretchVideos: number; features: FeatureKey[]; autoRenew: boolean; recommended: boolean };
/** freeDaily = the Free package's credits; once = given one time (CMS) rather than every day. */
export type Credits = { free: number; freeDaily: number; once?: boolean; package: number; topup: number; total: number };
export type BillingView = {
  prize: { enabled: boolean; pool: number; currency: string };
  demoPurchase: boolean; packageId: string | null; packageUntil: string | null; credits: Credits;
  /** The package that ended in the last 3 days (null while one is active), so the coach can say so. */
  lastPackage: { id: string; until: string } | null; costs: Record<CreditAction, number>;
  gated: FeatureKey[]; features: FeatureKey[]; locked: FeatureKey[]; packages: BillingPackageView[];
  /** Stretch videos the package opens (null = all); the others show Premium. */
  stretchOpen?: string[] | null;
};

/** App-side mirror of the server check; the server always re-checks. */
export const isLocked = (b: BillingView | null | undefined, key: FeatureKey) => !!b && b.locked.includes(key);
export const outOfCredits = (b: BillingView | null | undefined, action: CreditAction) => !!b && b.costs[action] > 0 && b.credits.total < b.costs[action];

/** Public CMS catalogue only; never includes account, wallet, usage or expiry. */
export type PublicBillingView = Pick<BillingView, 'prize' | 'demoPurchase' | 'costs' | 'gated' | 'packages'> & { freeOnce: boolean };

/** Whole days left until `until` (a part day counts as one). */
export const daysLeft = (until: string, now = Date.now()) => Math.max(0, Math.ceil((new Date(until).getTime() - now) / 86400000));
export type BillingAlert = { kind: 'expired' | 'noCredits' | 'ending'; packageId?: string; until?: string } | null;
/** What the coach should tell the user about their package and credits, most important first:
 *  a package that just ended, no credits left, then a multi-day package ending within a day. */
export function billingAlert(b: BillingView | null | undefined, now = Date.now()): BillingAlert {
  if (!b) return null;
  if (!b.packageId && b.lastPackage) return { kind: 'expired', packageId: b.lastPackage.id, until: b.lastPackage.until };
  if (b.credits.total <= 0) return { kind: 'noCredits' };
  const pkg = b.packageId ? b.packages.find(p => p.id === b.packageId) : undefined;
  if (pkg && b.packageUntil && pkg.durationDays > 1 && new Date(b.packageUntil).getTime() - now <= 86400000) return { kind: 'ending', packageId: pkg.id, until: b.packageUntil };
  return null;
}
