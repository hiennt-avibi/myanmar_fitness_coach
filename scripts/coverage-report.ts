// Coverage report (read-only): does every card / plan day contain each muscle group its title names (COVER_GROUPS),
// over 14 days and 4 "Change moves" in a row? Also lists the catalogue by place and group (what the CMS can offer).
// Run: DATABASE_URL=file:<db> PERSISTENCE_MODE=test npx tsx scripts/coverage-report.ts
import { prisma } from '@/shared/lib/prisma';
import { activeCatalog } from '@/server/catalog';
import { availableAt, hasCollectionVideo } from '@/shared/exercise-place';
import { buildWeek, groupOf, COVER_GROUPS, type DaySplit } from '@/shared/plan';

const SPLIT: Record<string, DaySplit> = { all: 'full', upperCore: 'upper_core', legs: 'legs', core: 'core', push: 'push', pull: 'pull', chest: 'chest_focus', back: 'back_focus', arms: 'arms', shoulders: 'shoulders' };
async function main() {
  const all = await prisma.exercise.findMany({ where: activeCatalog });
  const lib = all.map(e => ({ ...e, equipment: e.equipment as string[], primaryMuscles: e.primaryMuscles as string[], secondaryMuscles: e.secondaryMuscles as string[], tags: e.tags as string[], guidance: e.guidance as { perSide?: boolean } }));
  const byId = new Map(lib.map(e => [e.id, e]));
  for (const place of ['home', 'gym'] as const) {
    const pool = lib.filter(e => hasCollectionVideo(e));
    const cnt: Record<string, Record<string, number>> = {};
    for (const e of pool.filter(e => availableAt(e, place))) { const g = groupOf(e) ?? 'other'; (cnt[g] ??= {})[e.difficulty] = (cnt[g][e.difficulty] ?? 0) + 1; }
    console.log(`\n== ${place} catalogue by group/level ${JSON.stringify(cnt)}`);
    const focuses = place === 'home' ? ['upperCore', 'legs', 'core', 'all'] : ['push', 'pull', 'legs', 'core', 'all', 'chest', 'back', 'arms', 'shoulders'];
    for (const step of [0, 4, 7]) for (const focus of focuses) {
      const need = COVER_GROUPS[SPLIT[focus]] ?? []; let miss = 0, runs = 0; const missing = new Set<string>();
      for (let day = 0; day < 14; day++) { let avoid: string[] = [];
        for (let shuffle = 0; shuffle < 5; shuffle++) {
          const d = buildWeek({ program: 'personal', daysPerWeek: 1, library: pool, location: place, step, bmi: 23, week: 1, sessionMinutes: 15, splitOverride: SPLIT[focus], seed: 20000 + day + shuffle * 13, recentExerciseIds: avoid })[0];
          const groups = new Set(d.items.map(i => groupOf(byId.get(i.id) ?? {})));
          const lack = need.filter(g => !groups.has(g)); runs++; if (lack.length) { miss++; lack.forEach(g => missing.add(g)); }
          avoid = [...avoid, ...d.items.map(i => i.id)];
        } }
      console.log(`card ${place} ${focus} step ${step}: ${runs - miss}/${runs} complete${missing.size ? ' missing ' + [...missing].join(',') : ''}`);
    }
    for (const days of [3, 5]) { let miss = 0, n = 0; const missing = new Set<string>();
      for (let week = 1; week <= 8; week++) for (const d of buildWeek({ program: 'personal', daysPerWeek: days, library: pool, location: place, step: 2, bmi: 23, week, sessionMinutes: 30 })) {
        const need = COVER_GROUPS[d.split] ?? []; const groups = new Set(d.items.map(i => groupOf(byId.get(i.id) ?? {}))); n++;
        const lack = need.filter(g => !groups.has(g)); if (lack.length) { miss++; lack.forEach(g => missing.add(`${d.split}:${g}`)); } }
      console.log(`plan ${place} ${days} days x 8 weeks: ${n - miss}/${n} days complete${missing.size ? ' missing ' + [...missing].join(',') : ''}`);
    }
  }
}
main().finally(() => prisma.$disconnect());
