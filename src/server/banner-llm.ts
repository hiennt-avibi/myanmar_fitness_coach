// "Workouts for you": the LLM only re-orders and picks from a short list the rules already built (right muscle group,
// place, level, health limits, video). It is called only when the list has more moves than slots (the group can vary),
// answers with list numbers, and every answer is validated; any problem falls back to the rule pick. Token use is kept
// small: one short prompt per banner, results cached per user/banner/day/choice, and a daily cap per user.
import { gatewayConfigured } from './agent';
import { llmConfig } from './llm-config';
import { readCompletion } from './ai-plan';

// one line of coaching rules per banner (edit here to change how the LLM arranges a group)
export const FOCUS_RULES: Record<string, string> = {
  all: 'Full body: one legs, one push, one pull, one core; big moves first.',
  push: 'Chest, shoulders, triceps: compound presses first, triceps last.',
  pull: 'Back, lats, biceps: rows/pulldowns first, biceps last.',
  chest: 'Chest: presses first, then flyes or push-up variations.',
  back: 'Back and lats: vertical and horizontal pulls, lower back last.',
  shoulders: 'Shoulders: press first, then side and rear delts.',
  arms: 'Arms: alternate biceps and triceps.',
  upperCore: 'Chest, shoulders and core: push moves first, then core.',
  legs: 'Legs and glutes: squat or press first, then hamstrings, glutes, calves.',
  core: 'Core: mix static holds and moving crunches, include a rotation or side move.',
  cardio: 'Cardio: start easier, build up, finish with a lighter move.',
};

const cache = new Map<string, string[] | null>();
/** True when this banner/day/choice was already answered (no new LLM call, so no credit is spent). */
export const bannerPickCached = (key: string) => cache.has(key);
const calls = new Map<string, { day: number; n: number }>();
const DAILY_CAP = 25;

// muscles: worked muscles, main one first (set per exercise in the CMS); only the first 3 are sent to keep tokens low
export type PoolItem = { id: string; fresh: boolean; muscles: string[]; compound: boolean; name?: string; level?: string };

/** The LLM's pick as exercise ids (exactly `want`, `keep` included), or null to use the rule pick. */
export async function llmBannerPick(o: { userId: string; key: string; day: number; focus: string; location: 'home' | 'gym'; pool: PoolItem[]; want: number; keep: string[] }) {
  const free = o.want - o.keep.length;
  // the LLM sees only moves not done lately / not just shown. If those are not more than the slots, there is nothing
  // to choose (the rules take them all first, then fill), so no call is made.
  const pool = o.pool.filter(p => p.fresh);
  if (!await gatewayConfigured() || !FOCUS_RULES[o.focus] || free <= 0 || pool.length <= free) return null;
  if (cache.has(o.key)) return cache.get(o.key) ?? null;
  const used = calls.get(o.userId);
  const n = used?.day === o.day ? used.n : 0;
  if (n >= DAILY_CAP) return null;
  calls.set(o.userId, { day: o.day, n: n + 1 });
  // compact list: number, short name, worked muscles (main first, "+"-joined), C(ompound)/I(solation), level B/M/A.
  // CMS moves have random ids (cms-<uuid>), so the short exercise name is sent when known (owner request 2026-12-03).
  const lv = (l?: string) => l === 'advanced' ? 'A' : l === 'intermediate' ? 'M' : 'B';
  const label = (p: PoolItem) => (p.name ? p.name.split('—')[0].trim().slice(0, 40) : p.id.replace(/^(gym|vid|curated|home)-/, ''));
  const list = pool.map((p, i) => `${i + 1} ${label(p)} ${p.muscles.slice(0, 3).join('+') || '-'} ${p.compound ? 'C' : 'I'} ${lv(p.level)}`).join('\n');
  const prompt = `${o.location} workout. Pick ${free} different numbers and order them. ${FOCUS_RULES[o.focus]} Muscles: main first; spread the work, avoid picks that hit the same muscles only.\n${list}\nReply only a JSON array of numbers.`;
  let pick: string[] | null = null;
  try {
    const llm = await llmConfig();
    const res = await fetch(`${llm.baseUrl}/chat/completions`, { method: 'POST', headers: { Authorization: `Bearer ${llm.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: llm.model, messages: [{ role: 'user', content: prompt }], max_tokens: 200, temperature: 0.8 }), signal: AbortSignal.timeout(6000), cache: 'no-store' });
    if (res.ok) {
      const text = readCompletion(await res.text(), res.headers.get('content-type') ?? '');
      const m = text.match(/\[[\d,\s]*\]/);
      const nums = m ? (JSON.parse(m[0]) as number[]) : [];
      const ids = [...new Set(nums.filter(x => Number.isInteger(x) && x >= 1 && x <= pool.length).map(x => pool[x - 1].id))];
      if (ids.length >= free) pick = [...o.keep, ...ids.slice(0, free)];
    }
  } catch { /* timeout or gateway error: rule pick */ }
  if (cache.size > 2000) cache.clear();
  cache.set(o.key, pick);
  return pick;
}
