import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { effectiveWaterMl } from './plan';

// Monthly prize plan (Mytel proposal): the 5 paid subscribers with the most XP in the Asia/Yangon month win cash.
// XP (CMS-editable): each completed workout (the app credits at most one workout a day: the daily cap), each day the
// water goal is reached, each 7 consecutive workout days, and a bonus for a 30+ day package bought in the month.
// Paid subscriber = a real Mytel payment for a subscription whose period overlaps the month (demo/CMS grants excluded).
// The board only shows ranks; payouts stay a manual, owner-approved step (no money moves here).
export type XpRules = { workout: number; water: number; streak7: number; monthlyPackage: number };
export const DEFAULT_XP: XpRules = { workout: 50, water: 10, streak7: 100, monthlyPackage: 200 };
const OFFSET = 6.5 * 3600000; // Asia/Yangon has no DST
export const monthNow = (now = new Date()) => new Date(now.getTime() + OFFSET).toISOString().slice(0, 7);
const bounds = (month: string) => { const [y, m] = month.split('-').map(Number); return { from: new Date(Date.UTC(y, m - 1, 1) - OFFSET), to: new Date(Date.UTC(y, m, 1) - OFFSET) }; };
const prevDay = (d: string) => new Date(Date.parse(d + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);

export async function prizeSettings() {
  const row = await prisma.billingSetting.findUnique({ where: { id: 'main' } });
  const amounts = Array.isArray(row?.prizeAmounts) ? (row!.prizeAmounts as unknown[]).filter((n): n is number => Number.isInteger(n) && (n as number) >= 0).slice(0, 10) : [];
  const raw = (row?.xpRules ?? {}) as Record<string, unknown>;
  const rules = Object.fromEntries(Object.entries(DEFAULT_XP).map(([k, v]) => [k, Number.isInteger(raw[k]) && (raw[k] as number) >= 0 ? raw[k] as number : v])) as XpRules;
  return { enabled: row?.prizeEnabled ?? false, amounts, currency: row?.prizeCurrency ?? 'Ks', rules, pool: amounts.reduce((a, b) => a + b, 0) };
}

/** Ranked board for a month: eligible (paid) users only, highest XP first. */
export async function leaderboard(month = monthNow()) {
  const { from, to } = bounds(month), { rules } = await prizeSettings();
  const subs = await prisma.billingPackage.findMany({ where: { kind: 'subscription' }, select: { id: true, code: true, durationDays: true } });
  const codes = new Map(subs.map(p => [`grant:${p.code}`, p]));
  // real payments only (ref "mytel:…"): demo purchases and CMS gifts never make anyone eligible for cash.
  // A payment counts when its package period overlaps the month (bought before the month ends, still running in it).
  const longest = Math.max(1, ...subs.map(p => p.durationDays));
  const paid = (await prisma.creditLedger.findMany({ where: { ref: { startsWith: 'mytel:' }, action: { startsWith: 'grant:' }, createdAt: { gte: new Date(from.getTime() - longest * 86400000), lt: to } }, select: { userId: true, action: true, createdAt: true } }))
    .filter(g => { const p = codes.get(g.action); return !!p && g.createdAt.getTime() + p.durationDays * 86400000 > from.getTime(); });
  const paidGrants = paid.filter(g => g.createdAt >= from);
  const users = [...new Set(paid.map(g => g.userId))];
  if (!users.length) return [];
  const [people, credits, water, weights] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: users } }, select: { id: true, name: true, email: true, profile: { select: { nickname: true, waterGoalMl: true } } } }),
    prisma.workoutCredit.findMany({ where: { userId: { in: users }, day: { startsWith: month } }, select: { userId: true, day: true } }),
    prisma.waterLog.findMany({ where: { userId: { in: users }, day: { startsWith: month } }, select: { userId: true, day: true, ml: true } }),
    prisma.bodyMeasurement.findMany({ where: { userId: { in: users } }, orderBy: { recordedAt: 'desc' }, select: { userId: true, weightKg: true } }),
  ]);
  return people.map(u => {
    const days = [...new Set(credits.filter(c => c.userId === u.id).map(c => c.day))].sort();
    let run = 0, streaks = 0; days.forEach((d, i) => { run = i && days[i - 1] === prevDay(d) ? run + 1 : 1; if (run % 7 === 0) streaks++; });
    const kg = weights.find(w => w.userId === u.id)?.weightKg ?? null, byDay = new Map<string, number>();
    for (const w of water) if (w.userId === u.id) byDay.set(w.day, (byDay.get(w.day) ?? 0) + w.ml);
    const waterDays = [...byDay].filter(([d, ml]) => ml >= effectiveWaterMl(u.profile?.waterGoalMl, kg, days.includes(d))).length;
    const monthlyBonus = paidGrants.some(g => g.userId === u.id && (codes.get(g.action)?.durationDays ?? 0) >= 30);
    const xp = days.length * rules.workout + waterDays * rules.water + streaks * rules.streak7 + (monthlyBonus ? rules.monthlyPackage : 0);
    const first = (u.profile?.nickname || u.name || '').trim().split(/\s+/);
    const publicName = first[0] ? `${first[0]}${first[1] ? ` ${first[1][0]}.` : ''}` : '—';
    return { userId: u.id, email: u.email, name: u.name, publicName, xp, workouts: days.length, waterDays, streaks, monthlyBonus, lastDay: days.at(-1) ?? '' };
  }).sort((a, b) => b.xp - a.xp || b.workouts - a.workouts || a.lastDay.localeCompare(b.lastDay) || a.userId.localeCompare(b.userId));
}

/** User view: top ranks with public names only, plus the user's own rank and XP. */
export async function prizeFor(userId: string) {
  const s = await prizeSettings(), month = monthNow();
  if (!s.enabled) return { enabled: false as const };
  const board = await leaderboard(month), mine = board.findIndex(r => r.userId === userId);
  const [y, m] = month.split('-').map(Number), resets = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  return { enabled: true as const, month, resetsOn: resets, currency: s.currency, pool: s.pool, amounts: s.amounts, rules: s.rules,
    top: board.slice(0, Math.max(5, s.amounts.length)).map((r, i) => ({ rank: i + 1, name: r.publicName, xp: r.xp, me: r.userId === userId, prize: s.amounts[i] ?? 0 })),
    me: mine >= 0 ? { rank: mine + 1, xp: board[mine].xp, eligible: true } : { rank: null, xp: 0, eligible: false } };
}

// ---- CMS ----
export async function prizeAdmin(month?: string | null) {
  const m = month && /^\d{4}-\d{2}$/.test(month) ? month : monthNow();
  return { ...(await prizeSettings()), month: m, board: (await leaderboard(m)).slice(0, 50) };
}
export async function savePrizeSettings(raw: unknown) {
  const d = z.object({ enabled: z.boolean(), amounts: z.array(z.number().int().min(0).max(1_000_000_000)).min(1).max(10), currency: z.string().trim().min(1).max(8),
    rules: z.object({ workout: z.number().int().min(0).max(10000), water: z.number().int().min(0).max(10000), streak7: z.number().int().min(0).max(10000), monthlyPackage: z.number().int().min(0).max(10000) }).strict() }).strict().parse(raw);
  await prisma.billingSetting.upsert({ where: { id: 'main' }, create: { id: 'main', premiumFeatures: [], creditCosts: {}, prizeEnabled: d.enabled, prizeAmounts: d.amounts, prizeCurrency: d.currency, xpRules: d.rules },
    update: { prizeEnabled: d.enabled, prizeAmounts: d.amounts, prizeCurrency: d.currency, xpRules: d.rules } });
  return prizeSettings();
}
