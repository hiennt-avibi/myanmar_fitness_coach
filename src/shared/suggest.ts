import { availableAt, hasCollectionVideo } from './exercise-place';
import { doseFor, type Level } from './dose';
import { CARDIO_IDS, groupOf, groupsOf, type PlanItem } from './plan';
import type { Exercise } from './types';

// "Other choices" outside the personal plan: a few video moves for a focus (banner / quick / exercise detail),
// with the standard starting dose for the user's level. The plan itself keeps its stricter rules; these
// suggestions only exist so a user is never left with an empty screen and no way to start.
export const FOCUS_GROUPS: Record<string, string[] | null> = { all: null, upper: ['chest', 'back', 'arms', 'shoulders'], legs: ['legs'], core: ['core'], abs: ['core'], glutes: ['legs'], cardio: null, warmup: null,
  push: ['chest', 'shoulders', 'arms'], pull: ['back', 'arms'], chest: ['chest'], back: ['back'], arms: ['arms'], shoulders: ['shoulders'], upperCore: ['chest', 'shoulders', 'core'] };
const RANK = ['beginner', 'intermediate', 'advanced'];
const isPrep = (e: Exercise) => (e.tags ?? []).some(t => t === 'warmup' || t === 'cooldown');
const nums = (x: string) => x.split('–').map(Number).filter(n => !Number.isNaN(n));

/** Muscle groups and custom group tags for a focus, including multi:a,b,… */
export function focusParts(focus: string): { groups: string[] | null; tags: string[] } {
  if (focus.startsWith('multi:')) {
    const keys = focus.slice('multi:'.length).split(',').map(part => part.trim()).filter(Boolean);
    const tags = keys.filter(key => key.startsWith('group:'));
    const groups = keys.filter(key => !key.startsWith('group:') && key !== 'all' && key !== 'cardio' && key !== 'stretch' && key !== 'warmup');
    return { groups: groups.length ? groups : null, tags };
  }
  if (focus.startsWith('group:')) return { groups: null, tags: [focus] };
  if (focus === 'warmup') return { groups: null, tags: ['warmup'] };
  return { groups: FOCUS_GROUPS[focus] === undefined ? null : FOCUS_GROUPS[focus], tags: [] };
}

export function suggestedItem(e: Exercise, level: Level): PlanItem {
  const perSide = !!e.guidance?.perSide, d = doseFor({ tracking: e.tracking, equipment: e.equipment, tags: e.tags }, level, perSide);
  const [lo = 10, hi = lo] = nums(d.target), [restLo = 45] = nums(d.restSeconds), timed = d.unit === 'seconds';
  return { id: e.id, sets: Math.max(1, Number(d.sets) || 2), target: Math.round((lo + hi) / 2), unit: d.unit, rest: timed ? 15 : Math.max(15, restLo), perSide };
}
export const itemSeconds = (i: PlanItem) => i.sets * (i.perSide && i.unit === 'seconds' ? 2 : 1) * ((i.unit === 'seconds' ? i.target : i.target * 3) + i.rest);

export function suggestWorkout(library: Exercise[], o: { focus: string; minutes: number; location: 'home' | 'gym'; level: Level; anchor?: Exercise; anyPlace?: boolean }) {
  const count = o.minutes >= 30 ? 6 : o.minutes >= 20 ? 5 : 4;
  const parts = focusParts(o.focus);
  const groupOnly = o.focus.startsWith('group:') ? o.focus : '';
  const usable = library.filter(e => {
    if (!(o.anyPlace || (availableAt(e, o.location) && hasCollectionVideo(e))) || e.id === o.anchor?.id) return false;
    if (o.focus === 'warmup') return (e.tags ?? []).includes('warmup');
    if (isPrep(e)) return false;
    if (groupOnly) return (e.tags ?? []).includes(groupOnly);
    if (parts.tags.length && parts.groups) {
      const tagged = parts.tags.some(tag => (e.tags ?? []).includes(tag));
      const muscled = parts.groups.includes(groupOf(e) ?? '') || groupsOf(e).some(g => parts.groups!.includes(g));
      return tagged || muscled;
    }
    if (parts.tags.length) return parts.tags.some(tag => (e.tags ?? []).includes(tag));
    return true;
  });
  const byLevel = usable.filter(e => RANK.indexOf(e.difficulty) <= RANK.indexOf(o.level));
  const pool = byLevel.length >= 3 ? byLevel : usable;
  let picks: Exercise[];
  if (o.anchor) {
    const muscles = new Set([...(o.anchor.primaryMuscles ?? []), ...(o.anchor.secondaryMuscles ?? [])]);
    const score = (e: Exercise) => [...(e.primaryMuscles ?? []), ...(e.secondaryMuscles ?? [])].filter(m => muscles.has(m)).length;
    picks = [o.anchor, ...[...pool].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))];
  } else if (groupOnly || (parts.tags.length && !parts.groups)) {
    picks = [...pool];
  } else if (o.focus === 'cardio') {
    picks = [...CARDIO_IDS.map(id => pool.find(e => e.id === id)).filter((e): e is Exercise => !!e), ...pool];
  } else {
    const groups = parts.groups;
    const inFocus = groups ? [...pool.filter(e => groups.includes(groupOf(e) ?? '')), ...pool.filter(e => !groups.includes(groupOf(e) ?? '') && groupsOf(e).some(g => groups.includes(g)))] : [];
    // full body: rotate through muscle groups so one area does not dominate
    const mixed = groups ? [] : ['legs', 'chest', 'core', 'back', 'shoulders', 'arms'].flatMap((g, i, all) => pool.filter(e => groupOf(e) === g).slice(0, 2).map((e, k) => ({ e, k: k * all.length + i }))).sort((a, b) => a.k - b.k).map(x => x.e);
    picks = [...inFocus, ...mixed, ...pool];
  }
  const ordered = [...new Map(picks.map(e => [e.id, e])).values()];
  const items = ordered.slice(0, count).map(e => suggestedItem(e, o.level));
  // Fill the chosen time: add a set to each move in turn (max 6), then add more moves (max 8).
  const target = o.minutes * 60 * 0.92, total = () => items.reduce((n, i) => n + itemSeconds(i), 0);
  for (let guard = 0; total() < target && guard < 60; guard++) {
    // the player counts each side as a set and the server allows 8 per move: two-sided timed moves stop at 4
    const cap = (i: PlanItem) => (i.perSide && i.unit === 'seconds' ? 4 : 6);
    const grow = items.filter(i => i.sets < cap(i)).sort((a, b) => a.sets - b.sets)[0];
    if (grow) grow.sets++;
    else if (items.length < Math.min(8, ordered.length)) items.push(suggestedItem(ordered[items.length], o.level));
    else break;
  }
  const seconds = total();
  return { day: 1, week: 1, split: 'full' as const, items, minutes: Math.max(1, Math.round(seconds / 60)), seconds, suggested: true };
}
