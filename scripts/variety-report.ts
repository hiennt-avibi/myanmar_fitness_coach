// Variety report (read-only): how many different moves the weekly plan (8 weeks) and the free "Workouts for you"
// cards (14 days) actually use, compared with what the catalogue offers. Uses the app's own selection code.
// Run: DATABASE_URL=file:<db> PERSISTENCE_MODE=test npx tsx scripts/variety-report.ts
import { prisma } from '@/shared/lib/prisma';
import { activeCatalog } from '@/server/catalog';
import { availableAt, hasCollectionVideo } from '@/shared/exercise-place';
import { buildWeek, groupOf } from '@/shared/plan';
import { previewQuickWorkout } from '@/server/quick-workout';

async function main() {
  const all = await prisma.exercise.findMany({ where: activeCatalog });
  const lib = all.map(e => ({ ...e, equipment: e.equipment as string[], primaryMuscles: e.primaryMuscles as string[], secondaryMuscles: e.secondaryMuscles as string[], tags: e.tags as string[], guidance: e.guidance as { perSide?: boolean } }));
  for (const place of ['home', 'gym'] as const) {
    const pool = lib.filter(e => availableAt(e, place) && hasCollectionVideo(e));
    const byGroup: Record<string, number> = {}; for (const e of pool) { const g = groupOf(e) ?? 'other'; byGroup[g] = (byGroup[g] ?? 0) + 1; }
    console.log(`\n== ${place}: ${pool.length} moves with video (${pool.filter(e => e.cmsManaged).length} from CMS) by group ${JSON.stringify(byGroup)}`);
    for (const step of [0, 4]) {
      const used = new Map<string, number>(); const perWeek: number[] = [];
      for (let week = 1; week <= 8; week++) {
        const days = buildWeek({ program: 'personal', daysPerWeek: 3, library: pool, location: place, step, bmi: 23, week, sessionMinutes: 20 });
        const ids = days.flatMap(d => d.items.map(i => i.id)); perWeek.push(new Set(ids).size); for (const id of ids) used.set(id, (used.get(id) ?? 0) + 1);
      }
      console.log(`plan step ${step}: ${used.size} different moves over 8 weeks; per week ${perWeek.join('/')}; most repeated ${[...used.values()].sort((a, b) => b - a).slice(0, 3).join(',')} times`);
    }
  }
  const user = await prisma.fitnessProfile.findFirst({ where: { onboarded: true, intakeVersion: 1 }, select: { userId: true } });
  if (!user) { console.log('no onboarded user for free workouts'); return; }
  const realNow = Date.now;
  for (const [place, focuses] of [['home', ['upperCore', 'legs', 'core', 'cardio', 'all']], ['gym', ['push', 'pull', 'legs', 'core', 'cardio', 'all']]] as const) {
    for (const focus of focuses) {
      const used = new Set<string>(); let n = 0;
      for (let d = 0; d < 14; d++) {
        Date.now = () => realNow() + d * 86400000;
        try { const r = await previewQuickWorkout(user.userId, { focus, minutes: 20, location: place }); for (const i of r.items) used.add(i.id); n = r.items.length; } catch (e) { console.log(place, focus, (e as Error).message); break; }
      }
      Date.now = realNow;
      console.log(`free ${place} ${focus}: ${used.size} different moves over 14 days (${n} per workout)`);
    }
  }
}
main().finally(() => prisma.$disconnect());
