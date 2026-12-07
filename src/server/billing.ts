import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/shared/lib/prisma';
import { isProductAdmin } from './admin-auth';
import { ApiError } from './validation';
import { prizeSettings } from './prize';
import { activeCatalog } from './catalog';
import { stretchPool } from '@/shared/stretch';
import { channelOf, findPurchase, logPurchase } from './purchase-log';
import { isPremiumMove, ACTION_FEATURE, CREDIT_ACTIONS, DEFAULT_COSTS, FEATURES, type PublicBillingView, type BillingView, type CreditAction, type FeatureKey, type PackageKind } from '@/shared/billing';

// Credit model from the Mytel proposal. No charging happens here: Mytel billing will call activatePackage() once per
// paid transaction (ref = their transaction id). There is no free mode (owner 2026-11-30): every AI action spends credits,
// an empty balance blocks it, and gated features follow the package. The old BillingSetting.freeMode column is ignored.
type Tx = Prisma.TransactionClient;
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' });
/** Free-credit period key: the Asia/Yangon day, or one fixed key when the CMS gives free credits once (never reset). */
const freeKey = (s: { freeOnce: boolean }) => (s.freeOnce ? 'once' : today());
const keys = <T extends string>(v: unknown, all: readonly T[]) => all.filter(k => Array.isArray(v) && (v as string[]).includes(k));

async function settings(db: Tx | typeof prisma = prisma) {
  const row = await db.billingSetting.findUnique({ where: { id: 'main' } });
  const raw = (row?.creditCosts ?? {}) as Record<string, unknown>;
  const costs = Object.fromEntries(CREDIT_ACTIONS.map(a => [a, Number.isInteger(raw[a]) && (raw[a] as number) >= 0 ? raw[a] as number : DEFAULT_COSTS[a]])) as Record<CreditAction, number>;
  // gated = features limited by package (stored in the former premiumFeatures column); anything else is open to everyone
  return { demoPurchase: row?.demoPurchase ?? true, freeOnce: row?.freeOnce ?? false, costs, gated: keys(row?.premiumFeatures, FEATURES) };
}
const kindOf = (k: string): PackageKind => k === 'free' || k === 'topup' ? k : 'subscription';
type PkgRow = { id: string; kind: string; features: unknown; sortOrder: number; active: boolean };
/** Tier ladder (owner rule): a subscription has its own features plus everything in Free and in every active
 *  subscription placed before it (CMS display order). So a feature added to Daily is in Weekly and Monthly too. */
export function inheritedFeatures(pkg: PkgRow, all: PkgRow[]): FeatureKey[] {
  if (kindOf(pkg.kind) !== 'subscription') return [];
  // hidden (inactive) lower tiers still count, so hiding a cheaper package never takes benefits from paying subscribers
  const lower = all.filter(p => p.id !== pkg.id && (kindOf(p.kind) === 'free' ? p.active : kindOf(p.kind) === 'subscription' && p.sortOrder < pkg.sortOrder));
  return FEATURES.filter(f => lower.some(p => keys(p.features, FEATURES).includes(f)));
}
const effectiveFeatures = (pkg: PkgRow, all: PkgRow[]) => FEATURES.filter(f => keys(pkg.features, FEATURES).includes(f) || inheritedFeatures(pkg, all).includes(f));

async function state(db: Tx | typeof prisma, userId: string) {
  const [s, wallet, packages] = await Promise.all([settings(db), db.creditWallet.findUnique({ where: { userId } }),
    db.billingPackage.findMany({ orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }] })]);
  const free = packages.find(p => kindOf(p.kind) === 'free' && p.active) ?? packages.find(p => kindOf(p.kind) === 'free');
  const sub = wallet?.packageId && wallet.packageUntil && wallet.packageUntil.getTime() > Date.now() ? packages.find(p => p.id === wallet.packageId) : undefined;
  const freeDaily = free?.credits ?? 0, d = freeKey(s);
  const credits = { free: Math.max(0, freeDaily - (wallet?.freeDay === d ? wallet.freeUsed : 0)), freeDaily, once: s.freeOnce, package: sub ? wallet!.packageCredits : 0, topup: wallet?.topupCredits ?? 0, total: 0 };
  credits.total = credits.free + credits.package + credits.topup;
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
  const admin = await isProductAdmin(user?.email);
  const features = FEATURES.filter(f => admin || !s.gated.includes(f) || keys(free?.features, FEATURES).includes(f) || (!!sub && effectiveFeatures(sub, packages).includes(f)));
  return { s, wallet, packages, sub, credits, features, admin };
}

function publicPackages(packages: Awaited<ReturnType<typeof prisma.billingPackage.findMany>>) {
  return packages.filter(p => p.active).map(p => ({ id: p.id, code: p.code, kind: kindOf(p.kind), nameEn: p.nameEn, nameMy: p.nameMy, taglineEn: p.taglineEn, taglineMy: p.taglineMy, price: p.price, currency: p.currency, durationDays: p.durationDays, credits: p.credits, planMoves: p.planMoves, stretchVideos: p.stretchVideos, features: effectiveFeatures(p, packages), autoRenew: p.autoRenew, recommended: p.recommended }));
}

/** Public prices and effective benefits. No user lookup or write. */
export async function publicBilling(): Promise<PublicBillingView> {
  const [s, packages, prize] = await Promise.all([settings(), prisma.billingPackage.findMany({ orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }] }), prizeSettings()]);
  return { ...s, prize: { enabled: prize.enabled, pool: prize.pool, currency: prize.currency }, packages: publicPackages(packages) };
}

/** What the signed-in user sees: package, credits, unlocked/locked features and the active packages. */
export async function billingFor(userId: string): Promise<BillingView> {
  const { s, sub, wallet, credits, features, packages, admin } = await state(prisma, userId);
  const prize = await prizeSettings();
  return {
    prize: { enabled: prize.enabled, pool: prize.pool, currency: prize.currency },
    demoPurchase: s.demoPurchase, packageId: sub?.id ?? null, packageUntil: sub ? wallet!.packageUntil!.toISOString() : null, credits, costs: s.costs,
    lastPackage: !sub && wallet?.packageId && wallet.packageUntil && Date.now() - wallet.packageUntil.getTime() < 3 * 86400000 ? { id: wallet.packageId, until: wallet.packageUntil.toISOString() } : null,
    gated: s.gated, features, locked: FEATURES.filter(f => !features.includes(f)),
    packages: publicPackages(packages), stretchOpen: await openStretchIds(admin ? 0 : packageOf(sub, packages)?.stretchVideos ?? 0),
  };
}

const packageOf = (sub: { stretchVideos: number } | null | undefined, packages: { kind: string; active: boolean; stretchVideos: number }[]) => sub ?? packages.find(p => kindOf(p.kind) === 'free' && p.active);
/** Stretch videos a package opens: the first `limit` playable stretches, oldest first (null = every stretch). */
async function openStretchIds(limit: number) {
  if (limit <= 0) return null;
  const rows = await prisma.exercise.findMany({ where: activeCatalog, select: { id: true, tags: true, videoUrl: true, equipment: true, cmsManaged: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  return stretchPool(rows.map(r => ({ ...r, tags: r.tags as string[], equipment: r.equipment as string[] }))).slice(0, limit).map(e => e.id);
}
/** Stretch filter for this user's package (getPlan, quick workouts, session start). */
/** True while the user has an active paid package (more closing stretches in the plan than Free). */
export async function hasPaidPackage(userId: string) { const s = await state(prisma, userId); return s.admin || !!s.sub; }

export async function stretchAccess(userId: string) {
  const { sub, packages, admin } = await state(prisma, userId);
  const open = await openStretchIds(admin ? 0 : packageOf(sub, packages)?.stretchVideos ?? 0);
  return <T extends { id: string }>(e: T) => !open || open.includes(e.id);
}

/** Max moves per plan day for this user's package (0 = full plan). */
export async function planMovesFor(userId: string) {
  const { sub, packages, admin } = await state(prisma, userId);
  const free = packages.find(p => kindOf(p.kind) === 'free' && p.active);
  return admin ? 0 : (sub ?? free)?.planMoves ?? 0;
}

/** Plan access in ONE billing read: basic-plan size and the Premium-move filter (used by getPlan). */
export async function planAccess(userId: string) {
  const { sub, packages, features, admin } = await state(prisma, userId);
  const free = packages.find(p => kindOf(p.kind) === 'free' && p.active), open = features.includes('full_library');
  return { planMoves: admin ? 0 : (sub ?? free)?.planMoves ?? 0, allowed: <T extends { tags?: unknown }>(e: T) => open || !isPremiumMove(e) };
}

/** Exercise filter for this user: Premium moves only with full_library. */
export async function libraryFilter(userId: string) {
  const open = await featureOpen(userId, 'full_library');
  return <T extends { tags?: unknown }>(e: T) => open || !isPremiumMove(e);
}

/** Feature gate (403 PREMIUM_REQUIRED). */
export async function requireFeature(userId: string, key: FeatureKey) {
  if (!(await state(prisma, userId)).features.includes(key)) throw new ApiError(403, 'PREMIUM_REQUIRED', { feature: key });
}
export async function featureOpen(userId: string, key: FeatureKey) { return (await state(prisma, userId)).features.includes(key); }

/** Before an AI action: the feature must be unlocked and enough credits must be left (402 NO_CREDITS). */
export async function requireCredits(userId: string, action: CreditAction) {
  const { s, features, credits } = await state(prisma, userId);
  const feature = ACTION_FEATURE[action];
  if (feature && !features.includes(feature)) throw new ApiError(403, 'PREMIUM_REQUIRED', { feature });
  if (credits.total < s.costs[action]) throw new ApiError(402, 'NO_CREDITS', { action, cost: s.costs[action], left: credits.total });
}
export async function canSpend(userId: string, action: CreditAction) { try { await requireCredits(userId, action); return true; } catch { return false; } }

/** A credit hold taken BEFORE an AI action (so parallel requests cannot spend more than the balance), refunded if
 *  the action fails. null = nothing to hold (cost 0). */
export type CreditHold = { userId: string; action: CreditAction; day: string; free: number; package: number; topup: number } | null;

/** Checks the feature, then takes the action's credits atomically (one conditional update per balance).
 *  Throws 403 PREMIUM_REQUIRED or 402 NO_CREDITS. */
export async function reserveCredits(userId: string, action: CreditAction): Promise<CreditHold> {
  const { s, features, credits } = await state(prisma, userId);
  const feature = ACTION_FEATURE[action];
  if (feature && !features.includes(feature)) throw new ApiError(403, 'PREMIUM_REQUIRED', { feature });
  const cost = s.costs[action];
  if (!cost) return null;
  const d = freeKey(s), now = new Date(), freeDaily = credits.freeDaily;
  await prisma.creditWallet.upsert({ where: { userId }, create: { userId }, update: {} });
  const hold = (part: Partial<Record<'free' | 'package' | 'topup', number>>) => ({ userId, action, day: d, free: 0, package: 0, topup: 0, ...part });
  let taken: CreditHold = null;
  if (cost <= freeDaily) {
    if ((await prisma.creditWallet.updateMany({ where: { userId, freeDay: d, freeUsed: { lte: freeDaily - cost } }, data: { freeUsed: { increment: cost } } })).count) taken = hold({ free: cost });
    else if ((await prisma.creditWallet.updateMany({ where: { userId, NOT: { freeDay: d } }, data: { freeDay: d, freeUsed: cost } })).count) taken = hold({ free: cost });
  }
  if (!taken && (await prisma.creditWallet.updateMany({ where: { userId, packageUntil: { gt: now }, packageCredits: { gte: cost } }, data: { packageCredits: { decrement: cost } } })).count) taken = hold({ package: cost });
  if (!taken && (await prisma.creditWallet.updateMany({ where: { userId, topupCredits: { gte: cost } }, data: { topupCredits: { decrement: cost } } })).count) taken = hold({ topup: cost });
  if (!taken && credits.total >= cost) taken = await prisma.$transaction(async tx => { // a cost split across balances (rare): one transaction
    const now2 = await state(tx, userId); if (now2.credits.total < cost) return null;
    let due = cost; const f = Math.min(due, now2.credits.free); due -= f; const p = Math.min(due, now2.credits.package); due -= p; const t = Math.min(due, now2.credits.topup);
    const used = (now2.wallet?.freeDay === d ? now2.wallet.freeUsed : 0) + f;
    await tx.creditWallet.update({ where: { userId }, data: { freeDay: d, freeUsed: used, packageCredits: { decrement: p }, topupCredits: { decrement: t } } });
    return hold({ free: f, package: p, topup: t });
  });
  if (!taken) throw new ApiError(402, 'NO_CREDITS', { action, cost, left: credits.total });
  await prisma.creditLedger.create({ data: { userId, delta: -cost, action } });
  return taken;
}
/** Gives a hold back after the AI action failed (no credit is lost for a failed answer). */
export async function refundCredits(h: CreditHold) {
  if (!h) return;
  const back = h.free + h.package + h.topup;
  await prisma.$transaction(async tx => {
    const w = await tx.creditWallet.findUnique({ where: { userId: h.userId } }); if (!w) return;
    await tx.creditWallet.update({ where: { userId: h.userId }, data: {
      ...(h.free && w.freeDay === h.day ? { freeUsed: Math.max(0, w.freeUsed - h.free) } : {}),
      ...(h.package ? { packageCredits: { increment: h.package } } : {}), ...(h.topup ? { topupCredits: { increment: h.topup } } : {}) } });
    await tx.creditLedger.create({ data: { userId: h.userId, delta: back, action: `refund:${h.action}` } });
  }).catch(() => null);
}
/** Runs an AI action with a credit hold: credits are taken first and returned if the action throws. */
export async function withCredits<T>(userId: string, action: CreditAction, run: () => Promise<T>): Promise<T> {
  const hold = await reserveCredits(userId, action);
  try { return await run(); } catch (e) { await refundCredits(hold); throw e; }
}

/** Applies ONE paid transaction (Mytel callback later; CMS "record Mytel transaction" now). ref = the provider's
 *  transaction id (e.g. "mytel:TX123"), so the same payment is applied exactly once even when Mytel retries, the
 *  network repeats the call, or the owner also records it by hand in the CMS (same ref => { applied:false }).
 *  Subscription: credits for its days. Switching while a package is active never loses what was paid for: remaining
 *  package credits carry over, validity becomes the later end date, and the higher tier's features apply.
 *  Top-up: adds credits that stay until used. */
export async function activatePackage(userId: string, packageId: string, ref: string, note = '', actor = '') {
  const hadAiPlan = await featureOpen(userId, 'ai_plan');
  type Added = { packageCredits: number; topupCredits: number; seconds: number; from: string | null; until: string | null };
  let r: { applied: boolean; pkg?: Awaited<ReturnType<typeof prisma.billingPackage.findUnique>>; added?: Added };
  try {
    r = await prisma.$transaction(async tx => {
      let added: Added | undefined;
      if (await tx.creditLedger.findUnique({ where: { ref } })) return { applied: false };
      const pkg = await tx.billingPackage.findUnique({ where: { id: packageId } });
      if (!pkg || kindOf(pkg.kind) === 'free') throw new ApiError(400, 'UNKNOWN_PACKAGE');
      if (!await tx.user.findUnique({ where: { id: userId }, select: { id: true } })) throw new ApiError(404, 'NOT_FOUND');
      const wallet = await tx.creditWallet.findUnique({ where: { userId } }), now = Date.now();
      if (kindOf(pkg.kind) === 'topup') {
        await tx.creditWallet.upsert({ where: { userId }, create: { userId, topupCredits: pkg.credits }, update: { topupCredits: { increment: pkg.credits } } });
        added = { packageCredits: 0, topupCredits: pkg.credits, seconds: 0, from: null, until: null };
      } else {
        const active = !!wallet?.packageUntil && wallet.packageUntil.getTime() > now;
        const same = active && wallet!.packageId === pkg.id;
        const current = active ? await tx.billingPackage.findUnique({ where: { id: wallet!.packageId! } }) : null;
        const newEnd = (same ? wallet!.packageUntil!.getTime() : now) + pkg.durationDays * 86400000;
        const until = new Date(active && !same ? Math.max(wallet!.packageUntil!.getTime(), newEnd) : newEnd);
        const keep = current && !same && current.sortOrder > pkg.sortOrder ? current.id : pkg.id; // higher tier wins
        const packageCredits = (active ? wallet!.packageCredits : 0) + pkg.credits;
        await tx.creditWallet.upsert({ where: { userId }, create: { userId, packageId: pkg.id, packageUntil: until, packageCredits }, update: { packageId: keep, packageUntil: until, packageCredits } });
        // what this purchase really added (a lower tier inside a longer package adds credits but no time)
        added = { packageCredits: pkg.credits, topupCredits: 0, seconds: Math.max(0, Math.round((until.getTime() - (active ? wallet!.packageUntil!.getTime() : now)) / 1000)), from: new Date(active ? Math.min(wallet!.packageUntil!.getTime(), until.getTime()) : now).toISOString(), until: until.toISOString() };
      }
      await tx.creditLedger.create({ data: { userId, delta: pkg.credits, action: `grant:${pkg.code}`, ref, note: (actor ? `[${actor}] ${note}` : note).slice(0, 200) } });
      return { applied: true, pkg, added };
    });
  } catch (e) {
    // two identical callbacks at the same moment: the unique ref lets only one through; the other is a no-op
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') r = { applied: false };
    else throw e;
  }
  const email = (await prisma.user.findUnique({ where: { id: userId }, select: { email: true } }))?.email;
  if (r.applied && r.pkg && r.added) await logPurchase({ status: 'ok', channel: channelOf(ref), ref, userId, email, packageId: r.pkg.id, code: r.pkg.code, name: r.pkg.nameEn, kind: kindOf(r.pkg.kind), price: r.pkg.price, currency: r.pkg.currency, ...r.added, actor, note });
  else if (!r.applied) await logPurchase({ status: 'duplicate', channel: channelOf(ref), ref, userId, email, packageId, actor, note: 'same transaction already applied; nothing added' });
  // upgrade: a package with AI plan updates rebuilds this week's plan right away (spends the plan-update credits)
  if (r.applied && r.pkg && !hadAiPlan && kindOf(r.pkg.kind) === 'subscription' && await featureOpen(userId, 'ai_plan')) {
    const p = await prisma.fitnessProfile.findUnique({ where: { userId }, select: { onboarded: true, intakeVersion: true, planWeek: true, trainingLocation: true } });
    if (p?.onboarded && p.intakeVersion === 1) { const { startPlanJob } = await import('./ai-plan'); await startPlanJob(userId, p.planWeek, p.trainingLocation === 'gym' ? 'gym' : 'home', 'next').catch(() => null); }
  }
  return { applied: r.applied };
}

/** CMS support tool: add or remove credits (into the extra credits that never expire) and/or extend the current
 *  package by some days, with a required reason. Every change is written to the ledger. Never below zero. */
export async function adjustWallet(raw: unknown, actor = '') {
  const d = z.object({ userId: z.string().min(1).max(100), credits: z.number().int().min(-1_000_000).max(1_000_000), days: z.number().int().min(0).max(366),
    reason: z.string().trim().min(3).max(200) }).strict().parse(raw);
  if (!d.credits && !d.days) throw new ApiError(400, 'NOTHING_TO_CHANGE');
  return prisma.$transaction(async tx => {
    if (!await tx.user.findUnique({ where: { id: d.userId }, select: { id: true } })) throw new ApiError(404, 'NOT_FOUND');
    const w = await tx.creditWallet.findUnique({ where: { userId: d.userId } });
    const active = !!w?.packageId && !!w.packageUntil && w.packageUntil.getTime() > Date.now();
    if (d.days && !active) throw new ApiError(400, 'NO_ACTIVE_PACKAGE');
    const topup = Math.max(0, (w?.topupCredits ?? 0) + d.credits), delta = topup - (w?.topupCredits ?? 0);
    const until = d.days ? new Date(w!.packageUntil!.getTime() + d.days * 86400000) : undefined;
    await tx.creditWallet.upsert({ where: { userId: d.userId }, create: { userId: d.userId, topupCredits: topup }, update: { topupCredits: topup, ...(until ? { packageUntil: until } : {}) } });
    await tx.creditLedger.create({ data: { userId: d.userId, delta, action: d.days ? `adjust:+${d.days}d` : 'adjust', note: (actor ? `[${actor}] ${d.reason}` : d.reason).slice(0, 200) } });
    return { ok: true, delta, until: until?.toISOString() ?? null };
  });
}

// ---- CMS (callers pass requireCms + requireSameOrigin first) ----
export async function billingAdmin() {
  const [s, packages] = await Promise.all([settings(), prisma.billingPackage.findMany({ orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }] })]);
  const moves = await prisma.exercise.findMany({ select: { tags: true } });
  return { ...s, library: { total: moves.length, premium: moves.filter(isPremiumMove).length }, features: FEATURES, actions: CREDIT_ACTIONS, actionFeature: ACTION_FEATURE, packages: packages.map(p => ({ ...p, kind: kindOf(p.kind), features: keys(p.features, FEATURES), inherited: inheritedFeatures(p, packages) })) };
}
export async function saveBillingSettings(raw: unknown) {
  const d = z.object({ demoPurchase: z.boolean().optional(), freeOnce: z.boolean().optional(), gated: z.array(z.enum(FEATURES)).max(FEATURES.length), costs: z.object(Object.fromEntries(CREDIT_ACTIONS.map(a => [a, z.number().int().min(0).max(100)])) as Record<CreditAction, z.ZodNumber>).strict() }).strict().parse(raw);
  await prisma.billingSetting.upsert({ where: { id: 'main' }, create: { id: 'main', freeMode: false, freeOnce: d.freeOnce ?? false, premiumFeatures: [...new Set(d.gated)], creditCosts: d.costs, prizeAmounts: [500000, 400000, 300000, 200000, 100000], xpRules: {} }, update: { freeMode: false, ...(d.demoPurchase === undefined ? {} : { demoPurchase: d.demoPurchase }), ...(d.freeOnce === undefined ? {} : { freeOnce: d.freeOnce }), premiumFeatures: [...new Set(d.gated)], creditCosts: d.costs } });
  return settings();
}
const packageInput = z.object({
  id: z.string().min(1).max(100).optional(), code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_]{2,40}$/),
  kind: z.enum(['free', 'subscription', 'topup']), nameEn: z.string().trim().min(1).max(60), nameMy: z.string().trim().min(1).max(60),
  taglineEn: z.string().trim().max(80).default(''), taglineMy: z.string().trim().max(80).default(''),
  price: z.number().int().min(0).max(100_000_000), currency: z.string().trim().min(1).max(8), durationDays: z.number().int().min(0).max(3660),
  credits: z.number().int().min(0).max(1_000_000), planMoves: z.number().int().min(0).max(20), stretchVideos: z.number().int().min(0).max(200).default(0), features: z.array(z.enum(FEATURES)).max(FEATURES.length),
  autoRenew: z.boolean(), recommended: z.boolean(), active: z.boolean(), sortOrder: z.number().int().min(0).max(999),
}).strict();
export async function saveBillingPackage(raw: unknown) {
  const { id, ...d } = packageInput.parse(raw);
  if (d.kind === 'subscription' && (d.durationDays < 1 || d.price < 1)) throw new ApiError(400, 'SUBSCRIPTION_NEEDS_PRICE_AND_DAYS');
  if (d.kind === 'topup' && (d.price < 1 || d.credits < 1)) throw new ApiError(400, 'TOPUP_NEEDS_PRICE_AND_CREDITS');
  // store only what this package adds: features it already inherits from lower tiers are dropped
  const others = (await prisma.billingPackage.findMany()).filter(p => p.id !== id);
  const inherited = inheritedFeatures({ id: id ?? '', kind: d.kind, features: [], sortOrder: d.sortOrder, active: d.active }, others);
  const data = { ...d, features: [...new Set(d.features)].filter(f => !inherited.includes(f)), tier: d.kind === 'free' ? 'free' : 'premium',
    ...(d.kind === 'free' ? { price: 0, durationDays: 0, autoRenew: false, recommended: false } : {}),
    ...(d.kind === 'topup' ? { durationDays: 0, autoRenew: false, features: [], planMoves: 0, stretchVideos: 0 } : {}) };
  return prisma.$transaction(async tx => {
    if (await tx.billingPackage.findFirst({ where: { code: data.code, ...(id ? { NOT: { id } } : {}) } })) throw new ApiError(400, 'CODE_TAKEN');
    if (id && !await tx.billingPackage.findUnique({ where: { id } })) throw new ApiError(404, 'NOT_FOUND');
    if (data.kind === 'free' && data.active && await tx.billingPackage.findFirst({ where: { kind: 'free', active: true, ...(id ? { NOT: { id } } : {}) } })) throw new ApiError(400, 'ONE_FREE_PACKAGE');
    if (data.recommended) await tx.billingPackage.updateMany({ where: id ? { NOT: { id } } : {}, data: { recommended: false } }); // one "recommended" badge
    return id ? tx.billingPackage.update({ where: { id }, data }) : tx.billingPackage.create({ data });
  });
}
export async function deleteBillingPackage(raw: unknown) {
  const { id } = z.object({ id: z.string().min(1).max(100), confirm: z.literal(true) }).strict().parse(raw);
  const row = await prisma.billingPackage.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'NOT_FOUND');
  if (kindOf(row.kind) === 'free') throw new ApiError(400, 'FREE_REQUIRED');
  if (await prisma.creditWallet.count({ where: { packageId: id, packageUntil: { gt: new Date() } } })) throw new ApiError(400, 'PACKAGE_IN_USE');
  await prisma.$transaction(async tx => {
    if (kindOf(row.kind) === 'subscription') for (const up of await tx.billingPackage.findMany({ where: { kind: 'subscription', sortOrder: { gt: row.sortOrder } } }))
      await tx.billingPackage.update({ where: { id: up.id }, data: { features: [...new Set([...keys(up.features, FEATURES), ...keys(row.features, FEATURES)])] } });
    await tx.billingPackage.delete({ where: { id } });
  });
  return { ok: true };
}
/** CMS: give a package to an account (testing, promotions, support). */
export async function grantPackage(raw: unknown, actor = '') {
  const d = z.object({ userId: z.string().min(1).max(100), packageId: z.string().min(1).max(100), mytelTx: z.string().trim().max(100).regex(/^[\w.:-]*$/).default(''),
    reason: z.string().trim().min(3).max(200), requestId: z.string().trim().min(8).max(100) }).strict().parse(raw);
  // with a Mytel transaction id the ref matches the billing callback, so the same payment can never be applied twice;
  // without one, requestId (one per form opening) stops a double click from granting twice
  const ref = d.mytelTx ? `mytel:${d.mytelTx}` : `cms:${d.requestId}`;
  const r = await activatePackage(d.userId, d.packageId, ref, d.reason, actor).catch(async e => { await logPurchase({ status: 'failed', channel: channelOf(ref), ref, userId: d.userId, packageId: d.packageId, actor, note: d.reason, error: e instanceof ApiError ? e.code : 'REQUEST_FAILED' }); throw e; });
  if (!r.applied) throw new ApiError(409, 'ALREADY_APPLIED');
  return r;
}
/** CMS: take back exactly what one logged purchase added (double charge, refund done at Mytel, wrong grant).
 *  Package credits and extra credits come back only as far as they are still unspent; package time is shortened by
 *  the time that purchase added. Once per purchase (unique ledger ref), with a reason; written to ledger and log. */
export async function reversePurchase(raw: unknown, actor = '') {
  const d = z.object({ id: z.string().min(8).max(100), reason: z.string().trim().min(3).max(200) }).strict().parse(raw);
  const entry = await findPurchase(d.id);
  if (!entry || entry.status !== 'ok') throw new ApiError(404, 'NOT_FOUND');
  if (entry.reversedBy) throw new ApiError(409, 'ALREADY_REVERSED');
  const taken = await prisma.$transaction(async tx => {
    if (await tx.creditLedger.findUnique({ where: { ref: `reverse:${entry.id}` } })) throw new ApiError(409, 'ALREADY_REVERSED');
    const w = await tx.creditWallet.findUnique({ where: { userId: entry.userId } });
    if (!w) throw new ApiError(404, 'NOT_FOUND');
    const packageCredits = Math.min(entry.packageCredits ?? 0, w.packageCredits), topupCredits = Math.min(entry.topupCredits ?? 0, w.topupCredits);
    const seconds = w.packageUntil ? entry.seconds ?? 0 : 0;
    await tx.creditWallet.update({ where: { userId: entry.userId }, data: { packageCredits: w.packageCredits - packageCredits, topupCredits: w.topupCredits - topupCredits,
      ...(seconds ? { packageUntil: new Date(w.packageUntil!.getTime() - seconds * 1000) } : {}) } });
    await tx.creditLedger.create({ data: { userId: entry.userId, delta: -(packageCredits + topupCredits), action: `reverse:${entry.code ?? 'purchase'}`, ref: `reverse:${entry.id}`, note: `[${actor}] ${d.reason}`.slice(0, 200) } });
    return { packageCredits, topupCredits, seconds };
  });
  await logPurchase({ status: 'reversed', channel: entry.channel, ref: `reverse:${entry.id}`, reverses: entry.id, userId: entry.userId, email: entry.email, packageId: entry.packageId, code: entry.code, name: entry.name, taken, actor, note: d.reason });
  return { ok: true, taken, asked: { packageCredits: entry.packageCredits ?? 0, topupCredits: entry.topupCredits ?? 0, seconds: entry.seconds ?? 0 } };
}

/** Preview purchase (CMS "demo purchase" ON): confirming activates the package at once, without payment. One per
 *  request id, so a double tap or a network retry never applies it twice. Turn the switch off when Mytel is live. */
export async function demoPurchase(userId: string, raw: unknown) {
  const d = z.object({ packageId: z.string().min(1).max(100), requestId: z.string().min(8).max(100).regex(/^[\w-]+$/) }).strict().parse(raw);
  const ref = `demo:${userId}:${d.requestId}`;
  const r = await (async () => {
    if (!(await settings()).demoPurchase) throw new ApiError(403, 'DEMO_PURCHASE_OFF');
    const pkg = await prisma.billingPackage.findUnique({ where: { id: d.packageId } });
    if (!pkg || !pkg.active || kindOf(pkg.kind) === 'free') throw new ApiError(400, 'UNKNOWN_PACKAGE'); // hidden packages cannot be bought
    return activatePackage(userId, d.packageId, ref, 'demo purchase (no payment)');
  })().catch(async e => { await logPurchase({ status: 'failed', channel: 'demo', ref, userId, packageId: d.packageId, error: e instanceof ApiError ? e.code : 'REQUEST_FAILED' }); throw e; });
  if (r.applied) { const { logSupport } = await import('./support-log'); await logSupport(userId, 'purchase', 'DEMO_PURCHASE', d.packageId); }
  return { applied: r.applied, billing: await billingFor(userId) };
}

/** CMS: one account's profile for support (id, dates, activity), wallet, purchases and the support trail. */
export async function walletAdmin(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, createdAt: true, updatedAt: true,
    profile: { select: { onboarded: true, trainingLocation: true, planWeek: true, nickname: true } }, _count: { select: { workouts: true } } } });
  if (!user) throw new ApiError(404, 'NOT_FOUND');
  const [ledger, logs, lastWorkout, lastEvent] = await Promise.all([
    prisma.creditLedger.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 }),
    prisma.supportLog.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 }),
    prisma.workoutSession.findFirst({ where: { userId, status: 'completed' }, orderBy: { endedAt: 'desc' }, select: { endedAt: true } }),
    prisma.usageEvent.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
  ]);
  const purchases = await prisma.creditLedger.findMany({ where: { userId, action: { startsWith: 'grant:' } }, orderBy: { createdAt: 'desc' }, take: 100 });
  return { ...(await billingFor(userId)), user: { ...user, lastWorkoutAt: lastWorkout?.endedAt ?? null, lastActiveAt: lastEvent?.createdAt ?? user.updatedAt }, purchases, ledger, logs };
}
