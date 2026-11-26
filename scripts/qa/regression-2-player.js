// Full regression, part 2 (disposable preview only, ~8 min): new account -> LLM plan (fake gateway) -> play the whole
// Day 1 in the guided player (one-sided move: left, 5 s switch, mirrored right) -> finish + feedback -> plan lock state.
// Run: node scripts/qa/regression-2-player.js <previewUrl> <playwright-core dir> <chrome.exe> <outDir>
const [url, pwDir, chromeExe, OUT] = process.argv.slice(2);
const { chromium } = require(pwDir);
(async () => {
  if (!new URL(url).hostname.endsWith('.w.modal.host')) throw new Error('Disposable preview only');
  const R = [], errors = [], must = (c, m) => { if (!c) throw new Error(m); };
  const browser = await chromium.launch({ executablePath: chromeExe, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message));
  const check = async (id, name, fn) => { const t = Date.now(); try { const d = await fn(); R.push({ id, name, status: 'PASS', detail: d ?? '', s: Math.round((Date.now() - t) / 1000) }); } catch (e) { R.push({ id, name, status: 'FAIL', detail: String(e.message ?? e).slice(0, 300) }); await page.screenshot({ path: OUT + id + '-fail.png' }).catch(() => {}); } console.log(JSON.stringify(R.at(-1))); };
  const api = (path, data) => page.evaluate(async ([p, d]) => { const r = await fetch(p, d ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) } : {}); return { status: r.status, body: await r.json().catch(() => null) }; }, [path, data]);
  await page.goto(url); await page.evaluate(() => { localStorage.setItem('mingalar-locale', 'en'); localStorage.setItem('mingalar-music', 'none'); });
  const email = `player-${Date.now()}@example.test`;
  await check('P01', 'account + intake (Home, 3 days, 20 min) + LLM plan ready', async () => {
    must((await api('/api/auth/sign-up/email', { name: 'Player QA', email, password: 'Disposable-player-2026' })).status === 200, 'signup');
    const intake = await api('/api/training/intake', { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: { focusAreas: ['full'], waistGoal: 'maintain', gluteGoal: 'maintain', currentWaist: 'unsure', currentGlutes: 'unsure', protectedAreas: [] }, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false });
    must(intake.status === 200, 'intake ' + intake.status);
    for (let i = 0; i < 60; i++) { const j = (await api('/api/training/plan/ai-job')).body; if (j?.status === 'done') break; must(j?.status !== 'failed', 'job failed ' + j?.reason); await page.waitForTimeout(1000); }
    const plan = (await api('/api/training/plan?location=home')).body; must(plan.source === 'ai', 'source ' + plan.source);
    await api('/api/training/plan/ai-job/seen', {});
    return plan.days[0].items.map(i => `${i.id}${i.perSide ? '(per side)' : ''} ${i.sets}x${i.target}s`).join(', ');
  });
  await check('P02', 'start Day 1 from the plan screen into the guided player', async () => {
    await page.reload(); await page.locator('.mobile-nav').waitFor({ timeout: 20000 });
    await page.locator('button:has(svg.lucide-play)').first().click(); await page.waitForTimeout(1500);
    // plan screen Start -> workout intro (list of moves) -> Start again -> player
    for (let i = 0; i < 4 && !(await page.locator('.minimal-player').count()); i++) {
      const go = page.locator('.start-bar .start-bar-go, .workout-intro .start-bar-go').first(); /* not the per-day buttons: Day 2 is a disabled grey Start */ if (await go.count()) await go.click().catch(() => {}); await page.waitForTimeout(2500);
    }
    await page.locator('.minimal-player').waitFor({ timeout: 20000 });
  });
  const state = () => page.evaluate(() => ({ phase: (document.querySelector('.minimal-player')?.className.match(/phase-(\w+)/) ?? [])[1] ?? 'none', label: document.querySelector('.player-state')?.textContent ?? '', name: document.querySelector('.minimal-caption h2')?.textContent ?? '', mirrored: !!document.querySelector('.player-media video[data-side="2"]') && document.querySelector('.player-media video').currentSrc.includes('/mirror/'), summary: !!document.querySelector('.feedback-faces') || (!document.querySelector('.minimal-player') && /summary/i.test(document.body.innerText)) }));
  await check('P03', 'one-sided move: side 1 normal -> 5 s "Switch sides" mirrored -> side 2 mirrored', async () => {
    let s; for (let i = 0; i < 40; i++) { s = await state(); if (s.phase === 'work') break; await page.waitForTimeout(500); }
    must(/heel digs/i.test(s.name) && /left/i.test(s.label) && !s.mirrored, 'side 1 ' + JSON.stringify(s));
    await page.screenshot({ path: OUT + 'P03-side1.png' });
    await page.waitForTimeout(1500); await page.locator('.progress-next').click();
    for (let i = 0; i < 20; i++) { s = await state(); if (s.phase === 'rest') break; await page.waitForTimeout(300); }
    const restSeconds = Number((await page.locator('.minimal-count').textContent()).replace(/\D/g, ''));
    must(s.phase === 'rest' && /switch sides/i.test(s.label) && s.mirrored && restSeconds <= 5, 'switch ' + JSON.stringify(s) + ' ' + restSeconds);
    await page.screenshot({ path: OUT + 'P03-switch.png' });
    for (let i = 0; i < 30; i++) { s = await state(); if (s.phase === 'work') break; await page.waitForTimeout(400); }
    must(/right/i.test(s.label) && s.mirrored, 'side 2 ' + JSON.stringify(s));
    await page.screenshot({ path: OUT + 'P03-side2.png' });
    return `switch rest ${restSeconds}s`;
  });
  await check('P04', 'play through the whole day (Next on every set, rests run) to the summary; no stuck timers', async () => {
    const t = Date.now(); let sets = 1, last = '', stuck = 0;
    while (Date.now() - t < 15 * 60 * 1000) {
      const s = await state(); if (s.summary || s.phase === 'summary') break;
      if (s.phase === 'work') { await page.waitForTimeout(1300); if ((await state()).phase === 'work') { await page.locator('.progress-next').click().catch(() => {}); sets++; } }
      const key = s.phase + (await page.locator('.minimal-count').textContent().catch(() => '')); stuck = key === last ? stuck + 1 : 0; last = key;
      must(stuck < 40, 'player stuck at ' + key); await page.waitForTimeout(500);
    }
    must((await state()).summary, 'no summary after ' + Math.round((Date.now() - t) / 1000) + ' s');
    await page.screenshot({ path: OUT + 'P04-summary.png' });
    return `${sets} sets in ${Math.round((Date.now() - t) / 1000)} s`;
  });
  await check('P05', 'feedback saves; Day 1 done, can train again today, Day 2 locked until tomorrow', async () => {
    if (!(await page.locator('.feedback-faces').count())) await page.locator('main .button.primary').last().click(); /* summary -> feedback */
    await page.locator('.feedback-faces button').nth(1).click(); await page.waitForTimeout(2500);
    const plan = (await api('/api/training/plan?location=home')).body;
    must(plan.days[0].done, 'day 1 not done'); must(!plan.days[1].open && plan.lockedToday, 'day 2 open ' + JSON.stringify({ open: plan.days[1].open, locked: plan.lockedToday }));
    const boot = (await api('/api/fitness/bootstrap')).body; must(boot.stats.completed >= 1, 'not counted');
    const day2 = await api('/api/training/free', { name: 'Day 2', location: 'home', program: { key: plan.program, day: 2 }, exercises: plan.days[1].items.map(i => ({ exerciseId: i.id, sets: Math.min(8, i.sets * (i.perSide && i.unit === 'seconds' ? 2 : 1)), reps: i.target, restSeconds: Math.max(10, i.rest), targetKg: 0, timed: i.unit === 'seconds' })) });
    must(day2.status === 409 && day2.body.error === 'PLAN_DAY_LOCKED', 'day 2 start ' + day2.status + ' ' + JSON.stringify(day2.body));
    return `completed ${boot.stats.completed}, streak ${boot.stats.streak}`;
  });
  R.push({ id: 'P00', name: 'page errors during part 2', status: errors.length ? 'FAIL' : 'PASS', detail: errors.join(' | ').slice(0, 300) });
  console.log('RESULT ' + JSON.stringify({ email, results: R })); await browser.close();
})().catch(e => { console.log('CRASH ' + e.message); process.exit(1); });
