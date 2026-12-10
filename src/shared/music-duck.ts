/** Factor applied to the user's music volume while a voice cue is playing. */
export const DUCK_RATIO = 0.25;
/** Keep music ducked this long after the last cue ends so nearby cues stay one cluster. */
export const DUCK_HOLD_MS = 2500;
/** Ramp down quickly so speech is not covered. */
export const DUCK_DOWN_MS = 150;
/** Ramp up slowly so the return is not a jump. */
export const DUCK_UP_MS = 600;
const TICK_MS = 40;

export type Ducker = {
  begin(): void;
  end(): void;
  release(): void;
  level(): number;
};

export function createDucker(opts: {
  hold?: number;
  down?: number;
  up?: number;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
  onLevel?: (level: number) => void;
} = {}): Ducker {
  const hold = opts.hold ?? DUCK_HOLD_MS;
  const down = opts.down ?? DUCK_DOWN_MS;
  const up = opts.up ?? DUCK_UP_MS;
  const now = opts.now ?? (() => Date.now());
  const setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = opts.clearTimer ?? ((id) => clearTimeout(id as ReturnType<typeof setTimeout>));
  const onLevel = opts.onLevel;

  let active = 0;
  let current = 1;
  let holdId: unknown = null;
  let rampId: unknown = null;
  let rampFrom = 1;
  let rampTo = 1;
  let rampStart = 0;
  let rampDur = 0;

  function emit(level: number) {
    current = level;
    onLevel?.(level);
  }

  function cancelHold() {
    if (holdId == null) return;
    clearTimer(holdId);
    holdId = null;
  }

  function cancelRamp() {
    if (rampId == null) return;
    clearTimer(rampId);
    rampId = null;
  }

  function liveLevel() {
    if (rampDur <= 0) return current;
    const elapsed = now() - rampStart;
    if (elapsed <= 0) return rampFrom;
    if (elapsed >= rampDur) return rampTo;
    return rampFrom + (rampTo - rampFrom) * (elapsed / rampDur);
  }

  function tickRamp() {
    const elapsed = now() - rampStart;
    if (elapsed >= rampDur) {
      rampId = null;
      emit(rampTo);
      return;
    }
    emit(liveLevel());
    rampId = setTimer(tickRamp, Math.max(1, Math.min(TICK_MS, rampDur - elapsed)));
  }

  function ramp(to: number, dur: number) {
    cancelRamp();
    current = liveLevel();
    rampFrom = current;
    rampTo = to;
    rampStart = now();
    rampDur = dur;
    if (dur <= 0 || rampFrom === to) {
      emit(to);
      return;
    }
    const remaining = dur;
    rampId = setTimer(tickRamp, Math.max(1, Math.min(TICK_MS, remaining)));
  }

  function begin() {
    active += 1;
    cancelHold();
    ramp(DUCK_RATIO, down);
  }

  function end() {
    if (active <= 0) return;
    active -= 1;
    if (active !== 0) return;
    cancelHold();
    holdId = setTimer(() => {
      holdId = null;
      ramp(1, up);
    }, hold);
  }

  function release() {
    cancelHold();
    cancelRamp();
    active = 0;
    rampFrom = 1;
    rampTo = 1;
    rampDur = 0;
    emit(1);
  }

  return { begin, end, release, level: liveLevel };
}
