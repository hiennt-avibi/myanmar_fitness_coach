import { appendFile, mkdir, readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

// Purchase log: one JSON line per purchase attempt in <data dir>/logs/purchases-YYYY-MM.jsonl (a plain text file next to
// the database, so it needs no schema change and survives account deletion). It records who bought what through which
// channel, what was added (so a CMS reversal can take back exactly that), duplicates, failures and reversals.
// Money truth stays in the CreditLedger; this file is the readable audit trail for support.

/** Folder of the SQLite file (DATABASE_URL=file:/data/fitness.db -> /data), or DATA_DIR when set. */
export function dataDir() {
  if (process.env.DATA_DIR) return resolve(process.env.DATA_DIR);
  const url = process.env.DATABASE_URL ?? '';
  return url.startsWith('file:') ? dirname(resolve(url.slice(5).replace(/^\/\/(?=[A-Za-z]:)/, ''))) : resolve('.');
}
export const logDir = () => join(dataDir(), 'logs');

export type PurchaseStatus = 'ok' | 'duplicate' | 'failed' | 'reversed';
export type PurchaseEntry = {
  id: string; at: string; status: PurchaseStatus; channel: 'demo' | 'mytel' | 'cms' | 'other';
  userId: string; email?: string; packageId?: string; code?: string; name?: string; kind?: string; price?: number; currency?: string;
  /** what this purchase added (status ok): package credits, extra credits and package time in seconds */
  packageCredits?: number; topupCredits?: number; seconds?: number; from?: string | null; until?: string | null;
  ref?: string; actor?: string; note?: string; error?: string;
  /** status reversed: the purchase line it reverses and what could be taken back */
  reverses?: string; taken?: { packageCredits: number; topupCredits: number; seconds: number };
};

export const channelOf = (ref = ''): PurchaseEntry['channel'] => ref.startsWith('demo:') ? 'demo' : ref.startsWith('mytel:') ? 'mytel' : ref.startsWith('cms:') ? 'cms' : 'other';
const fileFor = (d: Date) => join(logDir(), `purchases-${d.toISOString().slice(0, 7)}.jsonl`);

/** Appends one line. Never throws: a log failure must not undo or block a purchase (the ledger already has it). */
export async function logPurchase(e: Omit<PurchaseEntry, 'id' | 'at'> & { id?: string }) {
  const entry: PurchaseEntry = { id: e.id ?? randomUUID(), at: new Date().toISOString(), ...e };
  try { await mkdir(logDir(), { recursive: true }); await appendFile(fileFor(new Date()), JSON.stringify(entry) + '\n', 'utf8'); }
  catch (error) { console.error('purchase log write failed', (error as Error).name); }
  return entry;
}

/** Newest first, from the latest monthly files; `q` matches email, user id, package code, ref or note. */
export async function readPurchases(opts: { q?: string | null; status?: string | null; limit?: number; months?: number } = {}) {
  const limit = opts.limit ?? 200, q = (opts.q ?? '').trim().toLowerCase();
  let files: string[] = [];
  try { files = (await readdir(logDir())).filter(f => /^purchases-\d{4}-\d{2}\.jsonl$/.test(f)).sort().reverse().slice(0, opts.months ?? 6); } catch { return []; }
  const all: PurchaseEntry[] = [];
  for (const f of files) {
    const text = await readFile(join(logDir(), f), 'utf8').catch(() => '');
    for (const line of text.split('\n')) { if (!line.trim()) continue; try { all.push(JSON.parse(line) as PurchaseEntry); } catch { /* a torn last line is skipped */ } }
  }
  const reversed = new Map(all.filter(e => e.status === 'reversed' && e.reverses).map(e => [e.reverses!, e]));
  return all.sort((a, b) => b.at.localeCompare(a.at))
    .filter(e => !opts.status || e.status === opts.status)
    .filter(e => !q || [e.email, e.userId, e.code, e.ref, e.note, e.actor, e.error].some(v => v?.toLowerCase().includes(q)))
    .slice(0, limit)
    .map(e => ({ ...e, reversedBy: reversed.get(e.id) ?? null }));
}
export async function findPurchase(id: string) {
  return (await readPurchases({ limit: 1_000_000, months: 24 })).find(e => e.id === id) ?? null;
}
