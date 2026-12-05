import { prisma } from '@/shared/lib/prisma';
import { muscleBalance } from '@/shared/plan';
import { ApiError } from './validation';
import { addDay, civilDay, weekOf } from './streak';

// Progress tab: workout history for the signed-in owner only (every query is scoped by the session user id).
const DAYS = 84; // 12 weeks heatmap
const minutesOf = (s: { startedAt: Date; endedAt: Date | null; totalPausedMs: number }) =>
  s.endedAt ? Math.max(1, Math.round((s.endedAt.getTime() - s.startedAt.getTime() - s.totalPausedMs) / 60000)) : 0;
const workSet = { completed: true, kind: { not: 'warmup' } };

async function zoneOf(userId: string) {
  const [game, profile] = await Promise.all([prisma.gameState.findUnique({ where: { userId }, select: { timezone: true } }), prisma.fitnessProfile.findUnique({ where: { userId }, select: { timezone: true } })]);
  return game?.timezone ?? profile?.timezone ?? 'Asia/Yangon';
}

export async function trainingHistory(userId: string, now = new Date()) {
  const tz = await zoneOf(userId);
  const today = civilDay(now, tz), monday = weekOf(today), start = addDay(monday, -77);
  const since = new Date(now.getTime() - (DAYS + 8) * 86400000);
  const recent = await prisma.workoutSession.findMany({ where: { userId, status: 'completed', endedAt: { gte: since } }, select: { endedAt: true, sets: { where: workSet, select: { exerciseId: true } } } });
  const counts: Record<string, number> = {};
  const week = { workouts: 0, sets: 0 }, work = new Map<string, number>();
  for (const s of recent) {
    const d = civilDay(s.endedAt!, tz);
    if (d < start) continue;
    counts[d] = (counts[d] ?? 0) + 1;
    if (d >= monday) { week.workouts++; week.sets += s.sets.length; for (const x of s.sets) work.set(x.exerciseId, (work.get(x.exerciseId) ?? 0) + 1); }
  }
  const lib = work.size ? await prisma.exercise.findMany({ where: { id: { in: [...work.keys()] } }, select: { id: true, primaryMuscles: true } }) : [];
  const balance = muscleBalance([...work].map(([id, sets]) => ({ id, sets })), lib.map(e => ({ id: e.id, primaryMuscles: e.primaryMuscles as string[] })));
  const list = await prisma.workoutSession.findMany({ where: { userId, status: 'completed', endedAt: { not: null } }, orderBy: { endedAt: 'desc' }, take: 30,
    select: { id: true, startedAt: true, endedAt: true, totalPausedMs: true, day: { select: { name: true } }, plan: { select: { name: true } }, _count: { select: { sets: { where: workSet } } } } });
  return { today, start, counts, week, insight: balance.issues[0] ?? null,
    sessions: list.map(s => ({ id: s.id, title: s.day?.name || s.plan?.name || '', day: civilDay(s.endedAt!, tz), minutes: minutesOf(s), sets: s._count.sets })) };
}

export async function historySession(userId: string, id: string) {
  const s = await prisma.workoutSession.findFirst({ where: { id, userId, status: 'completed' }, select: {
    id: true, startedAt: true, endedAt: true, totalPausedMs: true, day: { select: { name: true } }, plan: { select: { name: true } }, feedback: { select: { difficulty: true } },
    prescriptions: { where: { skipped: false }, orderBy: { order: 'asc' }, select: { exerciseId: true, sets: true, reps: true, timed: true } },
    sets: { where: workSet, orderBy: [{ loggedAt: 'asc' }, { setIndex: 'asc' }], select: { exerciseId: true, setIndex: true, reps: true, seconds: true, weightKg: true } } } });
  if (!s) throw new ApiError(404, 'NOT_FOUND');
  const order = [...new Set([...s.sets.map(x => x.exerciseId), ...(s.sets.length ? [] : s.prescriptions.map(p => p.exerciseId))])];
  const ex = order.length ? await prisma.exercise.findMany({ where: { id: { in: order } }, select: { id: true, name: true, translations: { select: { locale: true, name: true } } } }) : [];
  const byId = new Map(ex.map(e => [e.id, e]));
  const exercises = order.map(exerciseId => {
    const sets = s.sets.filter(x => x.exerciseId === exerciseId).sort((a, b) => a.setIndex - b.setIndex), e = byId.get(exerciseId), p = s.prescriptions.find(x => x.exerciseId === exerciseId);
    const loads = [...new Set(sets.map(x => x.weightKg).filter(w => w > 0))];
    return { exerciseId, name: e?.name ?? exerciseId, translations: e?.translations ?? [],
      reps: sets.length ? sets.map(x => x.seconds && !x.reps ? 0 : x.reps) : Array.from({ length: p?.sets ?? 0 }, () => p?.timed ? 0 : p?.reps ?? 0),
      seconds: sets.length ? sets.map(x => x.seconds) : Array.from({ length: p?.sets ?? 0 }, () => p?.timed ? p.reps : 0),
      weightKg: loads.length === 1 ? loads[0] : loads.length ? Math.max(...loads) : null };
  });
  return { id: s.id, title: s.day?.name || s.plan?.name || '', day: civilDay(s.endedAt!, await zoneOf(userId)), minutes: minutesOf(s), feeling: s.feedback?.difficulty ?? null,
    sets: s.sets.length || exercises.reduce((n, x) => n + x.reps.length, 0), exercises };
}
