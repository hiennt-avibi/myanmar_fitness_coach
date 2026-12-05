import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { ApiError } from './validation';
import { dataDir } from './purchase-log';
import { COACH_PROMPT_DEFAULT } from './coach-policy';

// LLM gateway settings edited in the CMS "AI" tab, stored as a small JSON file next to the database (<data dir>/ai-settings.json).
// The API key is encrypted (AES-256-GCM, key derived from the server's BETTER_AUTH_SECRET) and never sent to a browser.
// Anything left empty falls back to the server env (LLM_BASE_URL / LLM_API_KEY / LLM_MODEL / LLM_VISION_MODEL); the env key
// is only ever sent to the env base URL, never to a different URL typed in the CMS.

export const PLAN_PROMPT_DEFAULT = `You are an experienced personal trainer designing one week of a home/gym training plan inside the Mingalar Fit app.
Guidelines (knowledge to weigh, not hard rules):
- Beginners and inactive users start lighter; progress about 5-10% per week when sessions felt right and completion was high; hold or reduce after "too hard", low completion or pain.
- Every 4th week can be a lighter (deload) week.
- Balance muscle groups across the week; avoid two heavy moves for the same area back to back; start each day with an easy warm-up move and end with a calm move when the catalogue has one.
- Days are trained on user.trainingWeekdays in that order; when two training days are back to back, do not load the same muscle group hard on both.
- user.userSwaps lists moves the user replaced: prefer the "with" move and do not bring back the "replaced" one.
- Catalogue tags "warmup" / "cooldown" mark moves for the start / end of a day only; "cardio" marks cardio moves; "premium" moves are already filtered for this user.
- Each catalogue move has a main muscle "group" and "groups" (main first, then secondary groups it also works; set in the CMS). Coverage below counts the main group; use the secondary groups to spread work and avoid overloading the same area. A day trains every group its focus names: full = legs + chest + back + core, upper = chest + back + shoulders + arms, push = chest + shoulders + arms, pull = back + arms (warm-up / cool-down moves do not count).`;

type Stored = { baseUrl?: string; model?: string; visionModel?: string; apiKeyEnc?: string; keyHint?: string; coachPrompt?: string; planPrompt?: string; updatedAt?: string; updatedBy?: string };
export type LlmConfig = { baseUrl: string; apiKey: string; model: string; visionModel: string; coachPrompt: string; planPrompt: string };

const file = () => join(dataDir(), 'ai-settings.json');
const cipherKey = () => {
  const s = process.env.BETTER_AUTH_SECRET || '';
  if (!s) throw new ApiError(503, 'ENCRYPTION_KEY_MISSING');
  return createHash('sha256').update(`mingalar-ai-key:${s}`).digest();
};
function encrypt(plain: string) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', cipherKey(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), enc.toString('base64url')].join('.');
}
function decrypt(value: string) {
  try {
    const [v, iv, tag, enc] = value.split('.'); if (v !== 'v1') return '';
    const d = createDecipheriv('aes-256-gcm', cipherKey(), Buffer.from(iv, 'base64url')); d.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([d.update(Buffer.from(enc, 'base64url')), d.final()]).toString('utf8');
  } catch { return ''; } // server secret changed: the CMS shows "enter the key again"
}
const trimSlash = (u: string) => u.trim().replace(/\/+$/, '');

async function readStored(): Promise<Stored> {
  try { return JSON.parse(await readFile(file(), 'utf8')) as Stored; } catch { return {}; }
}
let cache: { at: number; value: LlmConfig } | null = null;
export const clearLlmCache = () => { cache = null; };

/** The effective gateway settings (CMS file first, then env). Cached for 15 s. */
export async function llmConfig(): Promise<LlmConfig> {
  if (cache && Date.now() - cache.at < 15000) return cache.value;
  const s = await readStored(), envBase = trimSlash(process.env.LLM_BASE_URL ?? '');
  const baseUrl = trimSlash(s.baseUrl || envBase);
  const cmsKey = s.apiKeyEnc ? decrypt(s.apiKeyEnc) : '';
  const apiKey = cmsKey || (baseUrl && baseUrl === envBase ? process.env.LLM_API_KEY ?? '' : '');
  const value = { baseUrl, apiKey, model: s.model || process.env.LLM_MODEL || '', visionModel: s.visionModel || process.env.LLM_VISION_MODEL || '',
    coachPrompt: s.coachPrompt ?? '', planPrompt: s.planPrompt ?? '' };
  cache = { at: Date.now(), value };
  return value;
}
export async function gatewayReady() { const c = await llmConfig(); return !!(c.baseUrl && c.apiKey && c.model); }

/** CMS view: never includes the key itself. */
export async function aiAdmin() {
  const s = await readStored(), c = await llmConfig(), envBase = trimSlash(process.env.LLM_BASE_URL ?? '');
  return {
    baseUrl: s.baseUrl ?? '', model: s.model ?? '', visionModel: s.visionModel ?? '', coachPrompt: s.coachPrompt ?? '', planPrompt: s.planPrompt ?? '',
    hasKey: !!s.apiKeyEnc, keyHint: s.keyHint ?? '', keyUnreadable: !!s.apiKeyEnc && !decrypt(s.apiKeyEnc),
    env: { baseUrl: envBase, model: process.env.LLM_MODEL ?? '', visionModel: process.env.LLM_VISION_MODEL ?? '', hasKey: !!process.env.LLM_API_KEY },
    effective: { baseUrl: c.baseUrl, model: c.model, visionModel: c.visionModel, ready: !!(c.baseUrl && c.apiKey && c.model), keyFrom: s.apiKeyEnc && c.apiKey ? 'cms' : c.apiKey ? 'env' : 'none' },
    defaults: { coachPrompt: COACH_PROMPT_DEFAULT, planPrompt: PLAN_PROMPT_DEFAULT },
    updatedAt: s.updatedAt ?? null, updatedBy: s.updatedBy ?? null,
  };
}

const httpsUrl = z.string().trim().max(300).refine(v => {
  if (!v) return true;
  try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash; } catch { return false; }
}, 'HTTPS_URL_REQUIRED');
const settingsInput = z.object({
  baseUrl: httpsUrl, model: z.string().trim().max(120).regex(/^[\w./:@-]*$/), visionModel: z.string().trim().max(120).regex(/^[\w./:@-]*$/),
  apiKey: z.string().trim().max(500).optional(), clearKey: z.boolean().optional(),
  coachPrompt: z.string().max(12000), planPrompt: z.string().max(8000),
}).strict();

/** Saves the CMS AI settings. apiKey: a new key (empty/absent keeps the stored one); clearKey removes it. Prompts equal to
 *  the default are stored empty, so later code updates of the default still apply. */
export async function saveAiSettings(raw: unknown, actor = '') {
  const d = settingsInput.parse(raw), old = await readStored();
  const keep = (v: string, def: string) => (v.trim() === def.trim() ? '' : v.trim());
  const next: Stored = {
    baseUrl: trimSlash(d.baseUrl), model: d.model, visionModel: d.visionModel,
    apiKeyEnc: d.clearKey ? undefined : d.apiKey ? encrypt(d.apiKey) : old.apiKeyEnc,
    keyHint: d.clearKey ? undefined : d.apiKey ? `••••${d.apiKey.slice(-4)}` : old.keyHint,
    coachPrompt: keep(d.coachPrompt, COACH_PROMPT_DEFAULT), planPrompt: keep(d.planPrompt, PLAN_PROMPT_DEFAULT),
    updatedAt: new Date().toISOString(), updatedBy: actor,
  };
  await mkdir(dataDir(), { recursive: true });
  const tmp = `${file()}.tmp`; await writeFile(tmp, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 }); await rename(tmp, file());
  clearLlmCache();
  return aiAdmin();
}

/** Connection test without a model call (no cost): lists the gateway's models with the effective key. */
export async function testAiConnection() {
  const c = await llmConfig();
  if (!c.baseUrl || !c.apiKey) return { ok: false, error: 'NOT_CONFIGURED' };
  try {
    const r = await fetch(`${c.baseUrl}/models`, { headers: { Authorization: `Bearer ${c.apiKey}` }, signal: AbortSignal.timeout(10000), cache: 'no-store' });
    if (!r.ok) return { ok: false, status: r.status, error: r.status === 401 || r.status === 403 ? 'KEY_REJECTED' : 'GATEWAY_ERROR' };
    const ids = (((await r.json().catch(() => ({}))) as { data?: { id?: string }[] }).data ?? []).map(m => m.id).filter((v): v is string => !!v);
    return { ok: true, status: r.status, models: ids.length, modelFound: ids.length ? ids.includes(c.model) : null, visionFound: c.visionModel && ids.length ? ids.includes(c.visionModel) : null };
  } catch (e) { return { ok: false, error: (e as Error).name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK_ERROR' }; }
}
