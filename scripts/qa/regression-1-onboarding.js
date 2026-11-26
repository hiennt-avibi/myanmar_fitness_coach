// Full regression, part 1 (disposable preview only): sign-up, welcome, 21-step intake via the UI, AI plan overlay with
// the fake streaming gateway (scripts/qa/fake-llm.js), plan screen (AI rationale, Day 1 open, Day 2 locked grey).
// Run: node <playwright-cli.js> -s=reg --raw run-code --filename scripts/qa/regression-1-onboarding.js
async page => {
  const origin = new URL(page.url()).origin; if (!new URL(origin).hostname.endsWith('.w.modal.host')) throw new Error('Disposable preview only');
  const OUT = 'D:/workout_fitness/output/playwright/regression/'; const R = []; const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const check = async (id, name, fn) => { try { const d = await fn(); R.push({ id, name, status: 'PASS', detail: d ?? '' }); } catch (e) { R.push({ id, name, status: 'FAIL', detail: String(e.message ?? e).slice(0, 300) }); await page.screenshot({ path: OUT + id + '-fail.png' }).catch(() => {}); } };
  const must = (c, m) => { if (!c) throw new Error(m); };
  const email = `regression-${Date.now()}@example.test`;
  await check('R01', 'sign-up with a disposable account', async () => {
    const r = await page.request.post(origin + '/api/auth/sign-up/email', { headers: { Origin: origin }, data: { name: 'Regression QA', email, password: 'Disposable-regression-2026' } });
    must(r.ok(), 'signup ' + r.status()); return email;
  });
  await page.evaluate(() => { sessionStorage.clear(); /* the welcome screen shows once per browser session */ localStorage.setItem('mingalar-locale', 'my-MM'); localStorage.setItem('mingalar-theme', 'light'); localStorage.setItem('mingalar-music', 'none'); });
  await page.setViewportSize({ width: 390, height: 844 }); await page.reload();
  await check('R02', 'welcome screen with imagery, then onboarding starts', async () => {
    await page.locator('.welcome-v2').waitFor({ timeout: 20000 }); await page.screenshot({ path: OUT + 'R02-welcome.png' });
    const img = await page.locator('.welcome-v2 img, .welcome-hero').count(); must(img > 0, 'no welcome imagery');
    await page.locator('.welcome-v2 .start-bar-go, .welcome-v2 .welcome-cta button, .welcome-v2 button.welcome-cta').first().click();
    await page.locator('.intake-v2').waitFor({ timeout: 15000 });
  });
  await check('R03', 'intake: required steps block Next until answered; review saves; home appears', async () => {
    const seen = [];
    for (let n = 0; n < 24; n++) {
      await page.locator('.intake-v2').waitFor();
      const step = await page.locator('.intake-v2').getAttribute('data-step'); seen.push(step);
      if (['sex', 'goal', 'level', 'activity', 'place', 'days', 'minutes', 'health'].includes(step) && !await page.locator('.quiz-next').isDisabled()) throw new Error('Required ' + step + ' enabled without answer');
      const pick = { sex: 2, goal: 3, level: 0, activity: 2, place: 0, days: 1, minutes: 1 }[step];
      if (pick !== undefined) await page.locator('.quiz-grid button').nth(pick).click();
      if (step === 'health') await page.locator('.intake-checks input').last().check();
      if (step === 'preferences') await page.locator('.quiz-option').first().click();
      if (['height', 'weight'].includes(step)) { await page.getByRole('slider').focus(); for (let k = 0; k < (step === 'height' ? 5 : 10); k++) await page.getByRole('slider').press('ArrowRight'); }
      const saved = step === 'review' ? page.waitForResponse(r => r.url().endsWith('/api/training/intake') && r.request().method() === 'POST') : null;
      await page.locator('.quiz-next').click();
      if (saved) { const r = await saved; must(r.ok(), 'intake ' + r.status()); break; }
    }
    return seen.join(',');
  });
  await check('R04', 'AI plan overlay: PT + real progress (never backwards) + done state', async () => {
    await page.locator('.aiplan').waitFor({ timeout: 20000 }); await page.screenshot({ path: OUT + 'R04-overlay-running.png' });
    const values = []; for (let i = 0; i < 60; i++) { const v = Number((await page.locator('.aiplan-meta strong').textContent().catch(() => '0%')).replace('%', '')); values.push(v); if (await page.locator('.aiplan-actions').count()) break; await page.waitForTimeout(700); }
    must(values.every((v, i) => i === 0 || v >= values[i - 1]), 'progress went backwards ' + values.join(','));
    must(await page.locator('.aiplan-actions').count(), 'never finished: ' + values.slice(-5).join(','));
    const box = await page.locator('.aiplan-card').boundingBox(); must(box && Math.abs(box.x - (390 - box.x - box.width)) < 4, 'card not centred');
    await page.screenshot({ path: OUT + 'R04-overlay-done.png' });
    await page.locator('.aiplan-actions .start-bar-go').click(); await page.waitForTimeout(1500);
    return values.filter((v, i) => i % 5 === 0).join('→');
  });
  await check('R05', 'plan is LLM-made (source ai) with varied moves; Day 1 open, Day 2 locked grey', async () => {
    const plan = await page.request.get(origin + '/api/training/plan?location=home').then(r => r.json()).catch(() => null);
    const p = plan?.days ? plan : await page.request.get(origin + '/api/training/plan').then(r => r.json());
    must(p.source === 'ai', 'source ' + p.source); must(p.aiRationale, 'no rationale');
    const d1 = p.days[0]; must(d1.items.length >= 3, 'few moves'); must(d1.items.some(i => i.id === 'vid-heel-digs' && i.perSide), 'heel digs per side missing');
    must(new Set(d1.items.map(i => i.target)).size > 1, 'all work times equal');
    must(p.days[0].open && !p.days[1].open, 'open flags ' + p.days.map(d => d.open).join(','));
    await page.screenshot({ path: OUT + 'R05-plan.png', fullPage: true });
    return `day1 ${d1.items.length} moves, ${d1.minutes} min, targets ${d1.items.map(i => i.target).join('/')}`;
  });
  R.push({ id: 'R00', name: 'page errors during part 1', status: errors.length ? 'FAIL' : 'PASS', detail: errors.join(' | ').slice(0, 300) });
  return { email, results: R };
}
