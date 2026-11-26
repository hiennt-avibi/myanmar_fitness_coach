// Local check (no database): which moves each "Workouts for you" banner picks at home and in the gym, using the real
// catalogue + media manifests and the same buildWeek logic as the server (quick-plan): 3 consecutive days, and the same
// day right after finishing that workout (its moves count as done in the last 48 h).
// Usage: npx tsx scripts/qa/banner-picks.ts
import catalog from '../../prisma/exercise-catalog.json';
import original from '../../prisma/exercise-media-original.json';
import wger from '../../prisma/exercise-media-wger.json';
import base from '../../prisma/exercise-media.json';
import guidance from '../../prisma/exercise-guidance.json';
import { buildWeek, minutesFor, type DaySplit } from '../../src/shared/plan';
import { availableAt, hasCollectionVideo } from '../../src/shared/exercise-place';

// same order as prisma/seed.ts: owner clips, then wger, then the older media file
const video = (id: string) => ((original as any)[id] ?? (wger as any)[id] ?? (base as any)[id])?.videoUrl ?? null;
const lib = (catalog as any[]).map(e => ({ ...e, videoUrl: video(e.id), guidance: (guidance as any)[e.id] }));
const SPLIT: Record<string, DaySplit> = { all: 'full', push: 'push', pull: 'pull', chest: 'chest_focus', back: 'back_focus', shoulders: 'shoulders', arms: 'arms', legs: 'legs', upperCore: 'upper_core', core: 'core', cardio: 'cardio' };
const BANNERS = { gym: ['all', 'push', 'pull', 'chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'cardio'], home: ['all', 'upperCore', 'legs', 'core', 'cardio'] } as const;

for (const place of ['gym', 'home'] as const) {
  // the server passes the place's moves plus body-weight moves with video
  const pool = lib.filter(e => (availableAt(e, place) || availableAt(e, 'home')) && hasCollectionVideo(e));
  console.log(`\n${place}`);
  for (const k of BANNERS[place]) {
    const run = (seed: number, recent: string[] = []) => buildWeek({ program: 'personal', daysPerWeek: 1, library: pool, location: place, step: 2, bmi: null, week: 1, sessionMinutes: 20, splitOverride: SPLIT[k], seed, recentExerciseIds: recent })[0];
    const show = (label: string, d: ReturnType<typeof run>) => console.log(`${k.padEnd(10)} ${label.padEnd(14)} ${String(minutesFor(d.items)).padStart(2)} min  ${d.items.map(i => i.id.replace(/^(gym|vid|curated|home)-/, '') + ' ' + i.sets + 'x' + i.target).join(', ')}`);
    const d1 = run(100);
    show('day 1', d1); show('day 2', run(101)); show('day 3', run(102));
    show('day 1 after it', run(100, d1.items.map(i => i.id)));
  }
}
