// Planning estimate only. A rep-based set always needs explicit completion.
export const REP_SECONDS_ESTIMATE = 3;
export function estimatedSetSeconds(reps: number, perSide = false) {
  return Math.max(0, Math.round(reps * REP_SECONDS_ESTIMATE * (perSide ? 2 : 1)));
}
export function countdownRemaining(seconds: number, elapsed: number) {
  return Math.max(0, seconds - Math.max(0, elapsed));
}
export function consumeActiveTime(remainderMs:number,deltaMs:number) {
  const total=Math.max(0,remainderMs)+Math.max(0,deltaMs);
  const seconds=Math.floor(total/1000);
  return {seconds,remainderMs:total-seconds*1000};
}
/** Short recovery between sets/rounds, with a fixed transition inside a round. */
export function setRest(base: number) {
  return Math.min(20, Math.max(15, Math.round(base)));
}
// Fatigue curve: rest grows through the session. First third 10-15 s, middle 20-25 s, last third 30-35 s;
// demanding moves (jumps, fast cardio, loaded lifts) get 40-45 s near the end. Lower bound when moving to a new
// exercise/round, upper bound between sets of the same exercise.
export const DEMANDING_IDS = new Set(['vid-jumping-jacks', 'vid-high-knees', 'vid-mountain-climbers', 'vid-butt-kicks', 'vid-shadow-boxing', 'vid-knee-to-elbow', 'curated-burpee', 'dataset-1373', 'vid-fast-feet']);
export function fatigueRest(progress: number, demanding: boolean, changesExercise: boolean) {
  const p = Math.min(1, Math.max(0, progress));
  const [lo, hi] = p < 1 / 3 ? [10, 15] : p < 2 / 3 ? [20, 25] : demanding ? [40, 45] : [30, 35];
  return changesExercise ? lo : hi;
}
export function blockRest(base: number, setIndex: number, timed: boolean, changesExercise: boolean, newRound = false, progress?: number, demanding = false) {
  // Rep sets (gym lifts) keep their prescribed rest, 45-120 s: 10-45 s is too short between heavy sets. Timed moves
  // (home circuits) follow the fatigue curve.
  if (progress !== undefined) return timed ? fatigueRest(progress, demanding, changesExercise && !newRound) : Math.max(fatigueRest(progress, demanding, changesExercise && !newRound), Math.min(120, Math.max(45, Math.round(base))));
  if (newRound) return setRest(base);
  if (changesExercise || timed) return 10;
  return setRest(base + (setIndex > 0 ? 5 : 0));
}

/** Work seconds by how hard a timed move is: hard moves shorter, light moves longer. For a one-sided clip the value
 *  is per side (the two sides together are a little longer than one normal block, e.g. 25 s + 25 s). */
export function workSecondsFor(id: string, base: number, tags: readonly string[] = [], oneSided = false) {
  const hard = DEMANDING_IDS.has(id) || tags.includes('jumping');
  const light = !hard && tags.includes('warmup');
  const work = hard ? Math.max(20, base - 10) : light ? base + 10 : base;
  return oneSided ? Math.max(15, Math.round(work * 0.6 / 5) * 5) : work;
}
