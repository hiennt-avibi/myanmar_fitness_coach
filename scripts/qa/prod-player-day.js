// Production player check on the owned test account (admin: every day open), visible Chrome, real mouse.
// Usage: node scripts/qa/prod-player-day.js <email> <password> <dayNumber> <playwright-core dir> <chrome.exe> <outDir>
const [email, password, dayArg, pwDir, chromeExe, OUT] = process.argv.slice(2); const DAY = Number(dayArg); const ORIGIN = 'https://fitness.aibinhdan.vn';
const { chromium } = require(pwDir);
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: false, args: ['--window-size=470,1000', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 430, height: 880 } })).newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
  const R = {}; const log = (k, v) => { R[k] = v; console.log(k, JSON.stringify(v)); };
  const tap = async (loc) => { await loc.first().waitFor({ timeout: 15000 }); await loc.first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(250); let b = null; for (let k = 0; k < 25; k++) { const x = await loc.first().boundingBox(); if (x && b && Math.abs(x.x - b.x) < 0.5 && Math.abs(x.y - b.y) < 0.5) break; b = x; await page.waitForTimeout(120); } const cx = b.x + b.width / 2, cy = b.y + b.height / 2; const hit = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '.' + String(e.className).slice(0, 40) + ' "' + (e.textContent || '').trim().slice(0, 20) + '"' : 'none'; }, [cx, cy]); await page.mouse.move(cx, cy, { steps: 10 }); await page.waitForTimeout(120); await page.mouse.click(cx, cy); await page.waitForTimeout(300); return hit; };
  const api = (p) => page.evaluate(async p => (await fetch(p)).json(), p);
  await page.goto(ORIGIN + '/'); await page.evaluate(() => { localStorage.setItem('mingalar-locale', 'en'); localStorage.setItem('mingalar-music', 'none'); });
  await page.evaluate(async ([e, p]) => fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: p }) }), [email, password]);
  await page.reload(); await page.locator('.hv-plan:not(.sk)').waitFor({ timeout: 20000 });
  const plan = await api('/api/training/plan?location=home'); const day = plan.days[DAY - 1];
  log('day', { day: DAY, open: day.open, done: day.done, items: day.items.map(i => `${i.id} ${i.sets}x${i.target}${i.perSide ? '/side' : ''}`) });
  // a half-finished session from an earlier run of this test would replace the Start button: end it first
  const active = (await api('/api/fitness/bootstrap')).activeSession;
  if (active) { const s = await api('/api/training/sessions/' + active.id); log('endedLeftover', await page.evaluate(async ([id, rev]) => (await fetch('/api/training/sessions/' + id + '/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ actionId: 'qa-prod-' + Date.now(), revision: rev, kind: 'abandon', confirm: true }) })).status, [active.id, s.revision ?? 0])); await page.reload(); await page.locator('.hv-plan:not(.sk)').waitFor(); }
  await tap(page.locator('.hv-plan')); await page.waitForTimeout(2000);
  await tap(page.locator('button:visible').filter({ hasText: /Start · Day/ })); // the plan screen offers the current day
  for (let i = 0; i < 12 && !(await page.locator('.minimal-player').count()); i++) { await page.waitForTimeout(1500); if (await page.locator('.minimal-player').count()) break; const go = page.locator('.workout-intro .start-bar-go:visible, .wi-footer button:visible').first(); if (await go.isVisible().catch(() => false)) await tap(go).catch(() => {}); }
  await page.locator('.minimal-player').waitFor({ timeout: 20000 });
  const st = () => page.evaluate(() => { const v = document.querySelector('.player-media video'); return { phase: (document.querySelector('.minimal-player')?.className.match(/phase-(\w+)/) ?? [])[1] ?? 'none', name: document.querySelector('.minimal-caption h2')?.textContent ?? '', label: document.querySelector('.player-state')?.textContent ?? '', side: v?.dataset.side ?? '', src: (v?.currentSrc ?? '').split('/media/')[1] ?? '', playing: !!v && !v.paused, count: document.querySelector('.minimal-count')?.textContent ?? '', done: !document.querySelector('.minimal-player') }; });
  const t0 = Date.now(); let sets = 0, last = '', stuck = 0; const trace = [];
  while (Date.now() - t0 < 25 * 60 * 1000) {
    const s = await st(); if (s.done) break;
    if (s.phase === 'rest' && s.side === '2' && !trace.some(t => t.startsWith('SWITCH'))) { trace.push(`SWITCH ${s.label} ${s.count} ${s.src}`); await page.screenshot({ path: OUT + `player-D${DAY}-switch.png` }); }
    if (s.phase === 'work') { await page.waitForTimeout(2500); const s2 = await st(); if (s2.phase === 'work') { trace.push(`${s2.name.split('—')[0].trim()}|${s2.label}|side${s2.side}|${s2.src}|${s2.playing ? 'playing' : 'PAUSED'}`); if (s2.side === '2' && !trace.some(t => t.startsWith('SIDE2'))) { trace.push('SIDE2'); await page.screenshot({ path: OUT + `player-D${DAY}-side2.png` }); } await tap(page.locator('.progress-next')); sets++; } }
    const key = s.phase + s.count; stuck = key === last ? stuck + 1 : 0; last = key; if (stuck > 40) { log('stuck', key); break; }
    await page.waitForTimeout(500);
  }
  log('played', { sets, seconds: Math.round((Date.now() - t0) / 1000), trace });
  await page.screenshot({ path: OUT + `player-D${DAY}-summary.png` });
  const cont = page.locator('button').filter({ hasText: /^Continue$/ });
  log('continue', { count: await cont.count(), hitAtCenter: await cont.count() ? await tap(cont) : 'none' });
  await page.waitForTimeout(2000); log('afterContinue', await page.evaluate(() => ({ feedback: !!document.querySelector('.feedback-faces'), text: (document.querySelector('main')?.innerText ?? '').slice(0, 80) })));
  if (await page.locator('.feedback-faces').count()) { await tap(page.locator('.feedback-faces button').nth(1)); await page.waitForTimeout(3000); await page.screenshot({ path: OUT + `player-D${DAY}-result.png` }); log('result', (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 160)); }
  const after = await api('/api/training/plan?location=home'); log('after', { done: after.days[DAY - 1].done, stats: (await api('/api/fitness/bootstrap')).stats, errors });
  await browser.close();
})().catch(e => { console.log('CRASH ' + e.message); process.exit(1); });
