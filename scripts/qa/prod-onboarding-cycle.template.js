// Production QA cycle on ONE owned test account only (user-approved 2026-11-15). Generated per variant by replacing
// the VARIANT_JSON token with { email, password, locale, picks: {step: index}, health: [indexes] | 'none', focus, prefs,
// equipment, clearance, label }. Every interaction is a visible mouse move + click or real key typing (no DOM .click()).
// 1) CMS (owner already signed in in this browser): find exactly this email and delete it (typed-email confirm).
// 2) Sign up again through the UI and run every onboarding step, 3) re-grant admin to this email only,
// 4) wait for the AI plan job and return a quality report of every day.
async page => {
  const V = VARIANT_JSON; const ORIGIN = 'https://fitness.aibinhdan.vn'; const OUT = 'output/playwright/prod/cycles/'; const R = { label: V.label, steps: [] };
  const tap = async (loc) => { await loc.scrollIntoViewIfNeeded(); let b = null; for (let k = 0; k < 20; k++) { const x = await loc.boundingBox(); if (x && b && Math.abs(x.x - b.x) < 0.5 && Math.abs(x.y - b.y) < 0.5) break; b = x; await page.waitForTimeout(120); } /* wait until it stops moving (entrance animations) */ if (!b) throw new Error('not visible'); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 }); await page.waitForTimeout(150); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(350); };
  const type = async (loc, text) => { await tap(loc); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.type(text, { delay: 18 }); };
  const usersMatching = () => page.evaluate(async e => (await (await fetch('/api/admin/users?q=' + encodeURIComponent(e))).json()).users.filter(u => u.email === e).length, V.email);
  // --- 1. delete own account in the CMS
  await page.goto(ORIGIN + '/admin', { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2000);
  const found = await usersMatching();
  if (found > 1) throw new Error('more than one match, refusing');
  if (found === 1) {
    await type(page.getByLabel('Tìm theo email hoặc tên'), V.email); await page.waitForTimeout(1500);
    const row = page.locator('section', { hasText: 'Tài khoản người dùng' }).locator('li', { hasText: V.email });
    if (await row.count() !== 1) throw new Error('row not unique');
    await tap(row.locator('button').last());
    await type(page.getByRole('dialog').locator('input'), V.email);
    const del = page.waitForResponse(r => r.url().includes('/api/admin/users/delete'), { timeout: 15000 }).catch(() => null);
    await tap(page.locator('.admin-danger').last());
    const d = await del; await page.waitForTimeout(1000);
    R.steps.push(`delete ${d ? d.status() : 'no request'}; left ${await usersMatching()}`);
  } else R.steps.push('no existing account');
  // --- 2. sign up + onboarding through the UI
  await page.evaluate(async () => fetch('/api/auth/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }));
  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(l => { sessionStorage.clear(); localStorage.setItem('mingalar-locale', l); localStorage.setItem('mingalar-theme', 'light'); localStorage.setItem('mingalar-music', 'none'); }, V.locale);
  await page.setViewportSize({ width: 430, height: 900 }); await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500);
  await tap(page.locator('.auth-v2 .use-email'));
  await tap(page.locator('.auth-v2 button').filter({ hasText: V.locale === 'en' ? 'Create account' : 'အကောင့်ဖွင့်' }).first());
  await type(page.locator('input[name=name]'), 'QA Prod'); await type(page.locator('input[type=email]'), V.email); await type(page.locator('input[type=password]'), V.password);
  await tap(page.locator('.auth-v2 form button').last());
  await page.locator('.welcome-v2').waitFor({ timeout: 20000 }); R.steps.push('signed up');
  await tap(page.locator('.welcome-v2 .start-bar-go, .welcome-v2 .welcome-cta button, .welcome-v2 button.welcome-cta').first());
  await page.locator('.intake-v2').waitFor({ timeout: 15000 });
  const answers = [];
  for (let n = 0; n < 26; n++) {
    await page.locator('.intake-v2').waitFor(); await page.waitForTimeout(450);
    const step = await page.locator('.intake-v2').getAttribute('data-step');
    if (['sex', 'goal', 'level', 'activity', 'place', 'equipment', 'days', 'minutes', 'health'].includes(step) && !await page.locator('.quiz-next').isDisabled()) R.steps.push('NOT BLOCKED ' + step);
    const pick = V.picks[step];
    if (pick !== undefined) { const b = page.locator('.quiz-grid button').nth(pick); answers.push(`${step}=${(await b.innerText()).replace(/\s+/g, ' ').slice(0, 40)}`); await tap(b); }
    if (step === 'equipment') for (const i of (V.equipment ?? [0, 1, 2, 3, 4])) { const b = page.locator('.quiz-grid button').nth(i); answers.push('equip+' + (await b.innerText()).replace(/\s+/g, ' ').slice(0, 20)); await tap(b); }
    if (step === 'preferences') for (const i of (V.prefs ?? [])) { const b = page.locator('.quiz-grid button').nth(i); answers.push('pref+' + (await b.innerText()).replace(/\s+/g, ' ').slice(0, 30)); await tap(b); }
    if (step === 'health') { if (V.health === 'none') { await tap(page.locator('.intake-checks .check').last()); answers.push('health=none'); } else for (const i of V.health) { const c = page.locator('.intake-checks .check').nth(i); answers.push('health+' + (await c.innerText()).replace(/\s+/g, ' ').slice(0, 40)); await tap(c); } }
    if (step === 'focus' && V.focus) { for (const on of await page.locator('.focus-choice.on').all()) await tap(on); for (const i of V.focus) { const b = page.locator('.focus-choice').nth(i); answers.push('focus+' + (await b.locator('strong').innerText())); await tap(b); } }
    if (step === 'clearance') { answers.push('clearance=' + !!V.clearance); if (V.clearance) await tap(page.locator('.check').first()); }
    if (step === 'height' || step === 'weight') { await tap(page.getByRole('slider')); for (let k = 0; k < 3; k++) await page.keyboard.press('ArrowRight'); }
    if (step === 'review') await page.screenshot({ path: OUT + V.label + '-review.png', fullPage: true });
    const saved = step === 'review' ? page.waitForResponse(r => r.url().endsWith('/api/training/intake') && r.request().method() === 'POST') : null;
    await tap(page.locator('.quiz-next'));
    if (saved) { const r = await saved; R.steps.push('intake ' + r.status()); break; }
  }
  R.answers = answers;
  // --- 3. re-grant admin to this email only (the grant is removed with the account)
  R.steps.push('grant ' + await page.evaluate(async e => (await fetch('/api/admin/admins/grant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e }) })).status, V.email));
  // --- 4. AI job + quality report
  const t0 = Date.now(); let job;
  for (let i = 0; i < 150; i++) { job = await page.evaluate(async () => (await fetch('/api/training/plan/ai-job')).json()); if (job && job.status !== 'running') break; await page.waitForTimeout(1500); }
  R.job = { status: job?.status, reason: job?.reason, seconds: Math.round((Date.now() - t0) / 1000) };
  await page.screenshot({ path: OUT + V.label + '-overlay.png' });
  R.plan = await page.evaluate(async () => {
    const boot = await (await fetch('/api/fitness/bootstrap')).json(); const prof = boot.profile; const loc = prof.trainingLocation === 'gym' ? 'gym' : 'home';
    const p = await (await fetch('/api/training/plan?location=' + loc)).json();
    const lib = await (await fetch('/api/training/exercises')).json(); const by = new Map(lib.map(e => [e.id, e]));
    const prot = prof.bodyPreferences?.protectedAreas ?? [];
    const bad = { knees: ['knee-loaded', 'jumping'], back: ['back-loaded'], shoulders: ['overhead'], wrists: ['wrist-loaded'] };
    const banned = new Set(prot.flatMap(a => bad[a] ?? []));
    const noJump = /no jumping/.test(prof.limitations ?? ''), screened = Object.values(prof.screening ?? {}).some(Boolean);
    return { chosen: prof.sessionMinutes, daysPerWeek: prof.daysPerWeek, loc, level: prof.experience, goal: prof.goal, limitations: prof.limitations, screened, protected: prot, source: p.source, rationale: p.aiRationale,
      plan: p.days.map(d => ({ day: d.day, open: d.open, split: d.split, minutes: d.minutes, n: d.items.length,
        unsafe: d.items.filter(i => { const t = by.get(i.id)?.tags ?? []; return t.some(x => banned.has(x)) || ((noJump || screened) && t.includes('jumping')); }).map(i => i.id),
        noVideo: d.items.filter(i => !by.get(i.id)?.videoUrl).map(i => i.id),
        items: d.items.map(i => `${(by.get(i.id)?.name ?? i.id).split('—')[0].trim()} ${i.sets}x${i.target}${i.unit === 'reps' ? 'r' : 's'}${i.perSide ? '/side' : ''}`) })) };
  });
  return R;
}
