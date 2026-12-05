// Stretching (owner request 2026-12-04): every workout ends with a few stretches that suit the muscles it trained.
// Stretches are the CMS videos marked "Giãn cơ" (tag `cooldown`); adding one in the CMS makes it available here, on the
// Home "Stretching" tab and in the AI coach's sessions. Deterministic: same day, same stretches.
import { hasCollectionVideo } from './exercise-place';
import type { PlanItem } from './plan';

export type StretchSource = { id: string; primaryMuscles?: string[]; secondaryMuscles?: string[]; tags?: string[]; videoUrl?: string | null; cmsManaged?: boolean; equipment: string[]; guidance?: { perSide?: boolean } | null };
export const STRETCH_SECONDS = 30;
export const isStretch = (e: { tags?: unknown }) => Array.isArray(e.tags) && e.tags.includes('cooldown');
/** Playable stretches: tagged in the CMS and with a video the player can show. */
export const stretchPool = <T extends StretchSource>(library: T[], avoidTags: ReadonlySet<string> = new Set()) =>
  library.filter(e => isStretch(e) && hasCollectionVideo(e) && !(e.tags ?? []).some(t => avoidTags.has(t)));
export const stretchItem = (e: StretchSource): PlanItem => ({ id: e.id, sets: 1, target: STRETCH_SECONDS, unit: 'seconds', rest: 10, perSide: !!e.guidance?.perSide });
/** Closing stretch time (owner 2026-12-05): about 20% of the workout, 2-6 min with a paid package; Free gets half.
 *  It is played after the workout and does not count toward the workout minutes. */
export function stretchSeconds(workoutMinutes: number, paid: boolean) {
  const full = Math.min(360, Math.max(120, Math.round(workoutMinutes * 60 * 0.2)));
  return paid ? full : Math.round(full / 2);
}
/** Seconds one stretch item plays: each set holds 30 s (each side when perSide) plus 10 s to change position. */
export const stretchItemSeconds = (i: Pick<PlanItem, 'sets' | 'target' | 'rest' | 'perSide'>) => i.sets * (i.target * (i.perSide ? 2 : 1) + i.rest);

/** The day's stretches filling the time budget: the AI's picks first when open to this user (chosen for the muscles that
 *  day trains), then the best muscle matches; when the package opens too few videos, the same stretches get more sets. */
export function dayStretches<T extends StretchSource>(aiPicks: readonly string[] | undefined, trained: { primary: string[]; secondary?: string[] }, pool: T[], budgetSec: number, exclude: readonly string[] = []): PlanItem[] {
  const open = new Map(pool.map(e => [e.id, e]));
  const first = [...new Set(aiPicks ?? [])].filter(id => open.has(id) && !exclude.includes(id)).map(id => stretchItem(open.get(id)!));
  const ranked = [...first, ...pickStretches(trained, pool, pool.length, [...exclude, ...first.map(i => i.id)])];
  const out: PlanItem[] = []; let used = 0;
  for (const item of ranked) { if (used >= budgetSec - 15) break; out.push(item); used += stretchItemSeconds(item); }
  for (let k = 0; out.length && used < budgetSec - 15 && k < 12; k++) { const item = out[k % out.length]; if (item.sets >= 3) break; item.sets++; used += stretchItemSeconds({ ...item, sets: 1 }); }
  return out;
}

/** Stretches for a workout: those for the muscles it trained first (main muscle counts double), then the others. */
export function pickStretches<T extends StretchSource>(trained: { primary: string[]; secondary?: string[] }, pool: T[], count: number, exclude: readonly string[] = []): PlanItem[] {
  if (count <= 0) return [];
  const main = new Set(trained.primary), side = new Set(trained.secondary ?? []);
  const score = (e: T) => (e.primaryMuscles ?? []).reduce((n, m) => n + (main.has(m) ? 2 : side.has(m) ? 1 : 0), 0) + (e.secondaryMuscles ?? []).reduce((n, m) => n + (main.has(m) ? 1 : 0), 0);
  return pool.filter(e => !exclude.includes(e.id))
    .map(e => ({ e, s: score(e) })).sort((a, b) => b.s - a.s || a.e.id.localeCompare(b.e.id))
    .slice(0, count).map(x => stretchItem(x.e));
}

/** Muscles a list of plan items trains (for pickStretches). */
export function trainedMuscles(items: { id: string }[], byId: Map<string, { primaryMuscles?: string[]; secondaryMuscles?: string[] }>) {
  const primary = new Set<string>(), secondary = new Set<string>();
  for (const i of items) { const e = byId.get(i.id); e?.primaryMuscles?.forEach(m => primary.add(m)); e?.secondaryMuscles?.forEach(m => secondary.add(m)); }
  return { primary: [...primary], secondary: [...secondary] };
}
