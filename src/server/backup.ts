import { copyFile, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { prisma } from '@/shared/lib/prisma';
import { dataDir, logDir } from './purchase-log';

// Daily backup inside the data folder: <data dir>/backups/<YYYY-MM-DD>/ holds a consistent SQLite copy (VACUUM INTO),
// the purchase logs and the AI settings file. Runs from the hourly scheduler tick, at most once a day; keeps 14 days.
// It protects against bad writes and mistakes; a copy outside this server is still needed against disk loss.
const KEEP = 14;
const day = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' });

export async function dailyBackup() {
  if (process.env.PERSISTENCE_MODE === 'test' && !process.env.BACKUP_IN_TESTS) return { skipped: 'test' };
  const root = join(dataDir(), 'backups'), dir = join(root, day());
  if (await stat(join(dir, 'fitness.db')).then(() => true, () => false)) return { skipped: 'done today' };
  await mkdir(dir, { recursive: true });
  const target = join(dir, 'fitness.db').replace(/'/g, "''"); // server-built path, never user input
  await prisma.$executeRawUnsafe(`VACUUM INTO '${target}'`);
  const logs = await readdir(logDir()).catch(() => [] as string[]);
  if (logs.length) { await mkdir(join(dir, 'logs'), { recursive: true }); for (const f of logs) await copyFile(join(logDir(), f), join(dir, 'logs', f)); }
  await copyFile(join(dataDir(), 'ai-settings.json'), join(dir, 'ai-settings.json')).catch(() => null);
  const old = (await readdir(root)).filter(n => /^\d{4}-\d{2}-\d{2}$/.test(n)).sort().slice(0, -KEEP);
  for (const n of old) await rm(join(root, n), { recursive: true, force: true });
  return { done: day(), removed: old.length };
}
