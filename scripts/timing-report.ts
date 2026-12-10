// Timing / intensity report (read-only): for every card length (10/15/20/30), level chip and Light/Medium/Hard, the real
// played length (app timing) vs the chosen one, and what changes between levels (moves, rounds, work/reps, rest).
// Run: DATABASE_URL=file:<db> PERSISTENCE_MODE=test npx tsx scripts/timing-report.ts
import { prisma } from '@/shared/lib/prisma';
import { activeCatalog } from '@/server/catalog';
import { hasCollectionVideo } from '@/shared/exercise-place';
import { buildWeek, applyIntensity, secondsFor, MAX_STEP, type DaySplit } from '@/shared/plan';

async function main() {
  const all = await prisma.exercise.findMany({ where: activeCatalog });
  const lib = all.map(e => ({ ...e, equipment: e.equipment as string[], primaryMuscles: e.primaryMuscles as string[], secondaryMuscles: e.secondaryMuscles as string[], tags: e.tags as string[], guidance: e.guidance as { perSide?: boolean } })).filter(e => hasCollectionVideo(e));
  const diff = new Map(lib.map(e => [e.id, e.difficulty[0].toUpperCase()]));
  let worst = 0; const off: string[] = [];
  for (const [place, focus] of [['home', 'upper_core'], ['home', 'legs'], ['home', 'full'], ['home', 'cardio'], ['gym', 'push'], ['gym', 'legs']] as [('home' | 'gym'), DaySplit][]) {
    console.log(`\n== ${place} ${focus}`);
    for (const minutes of [10, 15, 20, 30]) for (const [lv, base] of [['beg', 0], ['int', 4], ['adv', 7]] as const) for (const it of ['light', 'medium', 'hard'] as const) {
      const step = Math.max(0, Math.min(MAX_STEP, base + (it === 'light' ? -1 : it === 'hard' ? 1 : 0)));
      const d = buildWeek({ program: 'personal', daysPerWeek: 1, library: lib, location: place, step, bmi: 23, week: 1, sessionMinutes: minutes, splitOverride: focus, seed: 20001 })[0];
      const extras = buildWeek({ program: 'personal', daysPerWeek: 1, library: lib, location: place, step, bmi: 23, week: 1, sessionMinutes: minutes, splitOverride: focus, seed: 20008, recentExerciseIds: [...d.items.map(i => i.id), ...d.items.map(i => i.id)] })[0].items.filter(x => !d.items.some(i => i.id === x.id));
      const items = applyIntensity(d.items, it, minutes, step, extras), s = secondsFor(items), delta = s - minutes * 60;
      worst = Math.max(worst, Math.abs(delta)); if (Math.abs(delta) > 90) off.push(`${place} ${focus} ${minutes}m ${lv} ${it}: ${Math.round(s / 6) / 10} min`);
      if (minutes === 15 || minutes === 30) console.log(`${minutes}m ${lv} ${it.padEnd(6)} ${(Math.round(s / 6) / 10).toFixed(1).padStart(5)} min | ${items.length} moves ${items.map(i => `${i.sets}x${i.target}${i.unit === 'seconds' ? 's' : 'r'}/${i.rest}s${diff.get(i.id)}`).join(' ')}`);
    }
  }
  console.log(`\nworst |played - chosen| = ${Math.round(worst)} s; outside +-90 s: ${off.length}\n${off.join('\n')}`);
}
main().finally(() => prisma.$disconnect());
