import { afterAll, beforeAll, expect, test } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prisma } from '../src/shared/lib/prisma';
import { activatePackage, billingFor, demoPurchase, reversePurchase } from '../src/server/billing';
import { readPurchases } from '../src/server/purchase-log';
import { aiAdmin, llmConfig, saveAiSettings } from '../src/server/llm-config';
import { coachSystemPrompt } from '../src/server/coach-policy';

const prefix = `plog-${Date.now()}`, id = `${prefix}-u`; let dir = '';
const env = { ...process.env };
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mf-data-')); process.env.DATA_DIR = dir; process.env.BETTER_AUTH_SECRET ||= 'test-secret-for-encryption';
  delete process.env.LLM_BASE_URL; delete process.env.LLM_API_KEY; delete process.env.LLM_MODEL;
  await prisma.user.create({ data: { id, name: 'U', email: `${id}@example.test` } });
});
afterAll(async () => { process.env = env; await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); await rm(dir, { recursive: true, force: true }); });

test('purchase history: id, package, period, status; duplicates and failures are logged; one reversal takes back what was added', async () => {
  await activatePackage(id, 'pkg-week', `mytel:${prefix}-1`, 'paid', 'tester');
  await activatePackage(id, 'pkg-week', `mytel:${prefix}-1`, 'paid again'); // same Mytel transaction: nothing added
  await activatePackage(id, 'pkg-week', `mytel:${prefix}-2`, 'charged twice');
  await expect(demoPurchase(id, { packageId: 'no-such-package', requestId: `${prefix}-x` })).rejects.toThrow();
  const rows = await readPurchases({ q: id });
  expect(rows.map(r => r.status).sort()).toEqual(['duplicate', 'failed', 'ok', 'ok']);
  const second = rows.find(r => r.ref === `mytel:${prefix}-2`)!;
  expect(second).toMatchObject({ channel: 'mytel', code: 'WEEKLY_FIT', packageCredits: 700, email: `${id}@example.test` });
  expect(Date.parse(second.until!) - Date.parse(second.from!)).toBe(7 * 86400000); // extended from the first purchase's end
  expect(rows.find(r => r.status === 'failed')).toMatchObject({ channel: 'demo', error: 'UNKNOWN_PACKAGE' });
  const before = await billingFor(id);
  const r = await reversePurchase({ id: second.id, reason: 'Mytel charged twice' }, 'CMS test');
  expect(r.taken).toEqual({ packageCredits: 700, topupCredits: 0, seconds: 7 * 86400 });
  const after = await billingFor(id);
  expect(before.credits.package - after.credits.package).toBe(700);
  expect(Date.parse(before.packageUntil!) - Date.parse(after.packageUntil!)).toBe(7 * 86400000);
  await expect(reversePurchase({ id: second.id, reason: 'again' }, 'CMS test')).rejects.toMatchObject({ code: 'ALREADY_REVERSED' });
  expect((await readPurchases({ q: id, status: 'reversed' }))[0]).toMatchObject({ reverses: second.id, actor: 'CMS test' });
  expect((await prisma.creditLedger.findFirst({ where: { userId: id, action: 'grant:WEEKLY_FIT' } }))?.note).toBe('[tester] paid');
  // the log is a text file that stays after the account is deleted
  await prisma.user.delete({ where: { id } });
  expect((await readPurchases({ q: id })).length).toBe(5);
});

test('AI settings: key encrypted and never returned, HTTPS only, env key not sent to a CMS URL, prompts keep locked rules', async () => {
  expect((await llmConfig()).apiKey).toBe('');
  await expect(saveAiSettings({ baseUrl: 'http://insecure.example/v1', model: 'm', visionModel: '', coachPrompt: '', planPrompt: '' })).rejects.toThrow();
  const a = await saveAiSettings({ baseUrl: 'https://gw.example.com/v1/', model: 'fit-model', visionModel: '', apiKey: 'sk-test-secret-9876', coachPrompt: 'You are a calm coach.', planPrompt: '' }, 'CMS test');
  expect(JSON.stringify(a)).not.toContain('sk-test-secret-9876');
  expect(a).toMatchObject({ hasKey: true, keyHint: '••••9876', effective: { ready: true, keyFrom: 'cms', baseUrl: 'https://gw.example.com/v1' }, updatedBy: 'CMS test' });
  expect(await readFile(join(dir, 'ai-settings.json'), 'utf8')).not.toContain('sk-test-secret-9876');
  expect((await llmConfig()).apiKey).toBe('sk-test-secret-9876');
  const prompt = coachSystemPrompt('en', (await llmConfig()).coachPrompt);
  expect(prompt).toMatch(/^You are a calm coach\./); expect(prompt).toContain('SAFETY:'); expect(prompt).toContain('SECURITY:');
  // clear the CMS key: an env key for another URL is not used for the CMS URL
  process.env.LLM_BASE_URL = 'https://env-gateway.example/v1'; process.env.LLM_API_KEY = 'env-key';
  await saveAiSettings({ baseUrl: 'https://gw.example.com/v1', model: 'fit-model', visionModel: '', clearKey: true, coachPrompt: '', planPrompt: '' });
  expect((await llmConfig()).apiKey).toBe('');
  await saveAiSettings({ baseUrl: '', model: '', visionModel: '', coachPrompt: '', planPrompt: '' });
  expect(await llmConfig()).toMatchObject({ baseUrl: 'https://env-gateway.example/v1', apiKey: 'env-key' });
  expect((await aiAdmin()).effective.keyFrom).toBe('env');
});
