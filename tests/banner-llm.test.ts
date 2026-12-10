import { afterAll, beforeAll, expect, test } from 'vitest';
import http from 'node:http';
import { llmBannerPick } from '../src/server/banner-llm';

// A fake OpenAI-compatible gateway (no paid model call); counts requests and records the prompt size.
let server: http.Server; let reply = '[3,1]'; let requests = 0; let lastPrompt = '';
beforeAll(async () => {
  server = http.createServer((req, res) => { let body = ''; req.on('data', c => body += c); req.on('end', () => {
    requests++; lastPrompt = JSON.parse(body).messages[0].content;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: reply } }] })); }); });
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  process.env.LLM_BASE_URL = `http://127.0.0.1:${port}/v1`; process.env.LLM_API_KEY = 'test'; process.env.LLM_MODEL = 'fake-pt';
});
afterAll(() => { server.close(); delete process.env.LLM_BASE_URL; });

const pool = ['a', 'b', 'c', 'd'].map((id, i) => ({ id: `gym-${id}`, fresh: i > 0, muscles: ['chest', 'triceps'], compound: i < 2 }));
const base = { userId: 'u1', day: 1, focus: 'chest', location: 'gym' as const, pool, keep: [] as string[] };

test('the LLM pick is used in its order, cached, and the prompt stays short', async () => {
  // only the 3 fresh moves are listed (b, c, d), so [3,1] means d then b
  const pick = await llmBannerPick({ ...base, key: 'k1', want: 2 });
  expect(pick).toEqual(['gym-d', 'gym-b']);
  expect(lastPrompt).not.toContain(' R');
  expect(lastPrompt.length).toBeLessThan(400);
  expect(lastPrompt).toContain('chest+triceps');
  const before = requests;
  expect(await llmBannerPick({ ...base, key: 'k1', want: 2 })).toEqual(['gym-d', 'gym-b']);
  expect(requests).toBe(before);
});

test('no LLM call when the group cannot vary, and bad answers fall back to the rules', async () => {
  const before = requests;
  expect(await llmBannerPick({ ...base, key: 'k2', want: 4 })).toBeNull();
  expect(requests).toBe(before);
  reply = '[9, 9]';
  expect(await llmBannerPick({ ...base, key: 'k3', want: 2 })).toBeNull();
  reply = 'sorry';
  expect(await llmBannerPick({ ...base, key: 'k4', want: 2 })).toBeNull();
});

test('kept moves stay in the pick and the daily cap stops calls', async () => {
  reply = '[2,3]';
  expect(await llmBannerPick({ ...base, key: 'k5', want: 3, keep: ['gym-push'] })).toEqual(['gym-push', 'gym-c', 'gym-d']);
  for (let i = 0; i < 30; i++) await llmBannerPick({ ...base, userId: 'u2', key: `cap${i}`, want: 2 });
  const before = requests;
  expect(await llmBannerPick({ ...base, userId: 'u2', key: 'cap-last', want: 2 })).toBeNull();
  expect(requests).toBe(before);
});
