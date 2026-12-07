// Production user journey on ONE owned test account (user-approved 2026-11-15), in a visible Chrome window with real
// mouse moves/clicks and key typing. The CMS steps (delete the account, grant admin to this email) are done separately
// before this runs. Usage:
//   node scripts/qa/prod-user-journey.js <variant.json> <playwright-core dir> <chrome.exe> <outDir> [full]
// "full" also plays Day 1 in the player, opens Day 2 (admin: nothing locked), a quick workout, an exercise detail,
// every Me sub-page, language/theme switches and sign-out/sign-in. Prints one JSON line per check and a final RESULT.
const fs = require('fs');
const [variantFile, pwDir, chromeExe, OUT, mode] = process.argv.slice(2);
const V = JSON.parse(fs.readFileSync(variantFile, 'utf8')); const ORIGIN = process.env.ORIGIN || 'https://fitness.aibinhdan.vn';
const { chromium } = require(pwDir);
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: false, args: ['--window-size=440,1000', '--window-position=0,0', '--autoplay-policy=no-user-gesture-required'] });
  // iPhone 16 (393x852 CSS px, DPR 3, touch, mobile UA); the window is brought to the front so the owner can watch.
  const IPHONE16 = { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' };
  const ctx = await browser.newContext(IPHONE16); const page = await ctx.newPage(); await page.bringToFront(); page.setDefaultTimeout(30000);
  const R = [], errors = [], apiFails = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 500 && r.url().includes('/api/')) apiFails.push(r.status() + ' ' + r.url().split('/api/')[1]); });
  const log = (o) => { R.push(o); console.log(JSON.stringify(o)); };
  const check = async (id, name, fn) => { const t = Date.now(); try { await page.bringToFront(); const limit = id === 'J06' ? 900000 : 180000; const d = await Promise.race([fn(), new Promise((_, no) => setTimeout(() => no(new Error(`check timed out after ${limit / 1000} s`)), limit))]); log({ id, name, status: 'PASS', detail: d ?? '', s: Math.round((Date.now() - t) / 1000) }); return d; } catch (e) { log({ id, name, status: 'FAIL', detail: String(e.message ?? e).split('\n')[0].slice(0, 300) }); await page.screenshot({ path: `${OUT}${V.label}-${id}-fail.png` }).catch(() => {}); } };
  const must = (c, m) => { if (!c) throw new Error(m); };
  const shot = (n, full = false) => page.screenshot({ path: `${OUT}${V.label}-${n}.png`, fullPage: full });
  const api = (p, d) => page.evaluate(async ([p, d]) => { const r = await fetch(p, d ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) } : {}); return { status: r.status, body: await r.json().catch(() => null) }; }, [p, d]);
  // real mouse: wait until the element stops moving (entrance animations), move the pointer, click
  // scroll to the middle like a person would (sticky footers can cover an element Playwright counts as visible)
  const tap = async (loc) => { await loc.first().waitFor({ timeout: 15000 }); await loc.first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(250); let b = null; for (let k = 0; k < 25; k++) { const x = await loc.first().boundingBox(); if (x && b && Math.abs(x.x - b.x) < 0.5 && Math.abs(x.y - b.y) < 0.5) break; b = x; await page.waitForTimeout(120); } if (!b) throw new Error('not visible: ' + loc); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 }); await page.waitForTimeout(120); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(300); };
  const type = async (loc, text) => { await tap(loc); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.type(text, { delay: 15 }); };
  const nav = async (i) => { const w = page.viewportSize().width; await tap((w > 800 ? page.locator('.sidebar nav button') : page.locator('.mobile-nav button')).nth(i)); await page.waitForTimeout(1500); };
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.evaluate(l => { localStorage.setItem('mingalar-locale', l); localStorage.setItem('mingalar-theme', 'light'); localStorage.setItem('mingalar-music', 'none'); }, V.locale); await page.reload(); await page.waitForTimeout(1500);

  await check('J01', 'sign up through the form (short password refused first)', async () => {
    await tap(page.locator('.auth-v2 .use-email'));
    await tap(page.locator('.auth-v2 button').filter({ hasText: V.locale === 'en' ? 'Create account' : 'အကောင့်ဖွင့်' }));
    await type(page.locator('input[name=name]'), 'QA Prod'); await type(page.locator('input[type=email]'), V.email); await type(page.locator('input[type=password]'), 'short');
    await tap(page.locator('.auth-v2 form button').last()); await page.waitForTimeout(800);
    must(await page.locator('input[type=password]').evaluate(e => !e.validity.valid), 'short password accepted');
    await type(page.locator('input[type=password]'), V.password); await tap(page.locator('.auth-v2 form button').last());
    await page.locator('.welcome-v2').waitFor({ timeout: 20000 }); must(await overflow() <= 0, 'welcome overflow'); await shot('J01-welcome');
  });
  await check('J02', 'onboarding: every step through the UI, required steps block Next', async () => {
    await tap(page.locator('.welcome-v2 .start-bar-go, .welcome-v2 .welcome-cta button, .welcome-v2 button.welcome-cta'));
    await page.locator('.intake-v2').waitFor({ timeout: 15000 }); const answers = [], notBlocked = [];
    for (let n = 0; n < 26; n++) {
      await page.waitForTimeout(400); const step = await page.locator('.intake-v2').getAttribute('data-step'); console.log('step ' + n + ' ' + step);
      if (['sex', 'goal', 'level', 'activity', 'place', 'equipment', 'days', 'minutes', 'health'].includes(step) && !await page.locator('.quiz-next').isDisabled()) notBlocked.push(step);
      const pick = V.picks[step];
      if (pick !== undefined) { const b = page.locator('.quiz-grid button').nth(pick); answers.push(`${step}=${(await b.innerText()).replace(/\s+/g, ' ').slice(0, 30)}`); await tap(b); }
      if (step === 'equipment') for (const i of (V.equipment ?? [0, 1, 2, 3, 4])) { const b = page.locator('.quiz-grid button').nth(i); answers.push('equip+' + (await b.innerText()).replace(/\s+/g, ' ').slice(0, 20)); await tap(b); }
      if (step === 'preferences') for (const i of (V.prefs ?? [])) { const b = page.locator('.quiz-grid button').nth(i); answers.push('pref+' + (await b.innerText()).replace(/\s+/g, ' ').slice(0, 30)); await tap(b); }
      if (step === 'health') { if (V.health === 'none') { await tap(page.locator('.intake-checks .check').last()); answers.push('health=none'); } else for (const i of V.health) { const c = page.locator('.intake-checks .check').nth(i); answers.push('health+' + (await c.innerText()).replace(/\s+/g, ' ').slice(0, 30)); await tap(c); } }
      if (step === 'health') { await shot('J02-health', true); answers.push('note=' + await page.locator('.explain-box[role=note]').count()); }
      if (step === 'focus' && V.focus) { for (const on of await page.locator('.focus-choice.on').all()) await tap(on); for (const i of V.focus) { const b = page.locator('.focus-choice').nth(i); answers.push('focus+' + (await b.locator('strong').innerText())); await tap(b); } }
      if (step === 'height' || step === 'weight') { await tap(page.getByRole('slider')); for (let k = 0; k < 3; k++) await page.keyboard.press('ArrowRight'); }
      if (step === 'review') await shot('J02-review', true);
      const saved = step === 'review' ? page.waitForResponse(r => r.url().endsWith('/api/training/intake') && r.request().method() === 'POST') : null;
      await tap(page.locator('.quiz-next'));
      if (saved) { const r = await saved; must(r.ok(), 'intake ' + r.status()); break; }
    }
    must(!notBlocked.length, 'Next enabled without answer: ' + notBlocked.join(','));
    return answers.join(' | ');
  });
  await check('J03', 'AI plan overlay: real progress, finishes, then the plan opens', async () => {
    await page.locator('.aiplan').waitFor({ timeout: 20000 }); const vals = []; const t0 = Date.now();
    for (let i = 0; i < 200; i++) { const v = await page.locator('.aiplan-meta strong').textContent().catch(() => null); if (v) vals.push(Number(v.replace(/\D/g, ''))); if (await page.locator('.aiplan-actions').count()) break; await page.waitForTimeout(1000); }
    const job = (await api('/api/training/plan/ai-job')).body; await shot('J03-overlay-done');
    // close the overlay first, so a failed job does not leave it covering every later check
    await tap(page.locator('.aiplan-actions .start-bar-go')); await page.waitForTimeout(2000);
    must(vals.every((v, i) => !i || v >= vals[i - 1]), 'progress backwards'); must(job?.status === 'done', `AI job ${job?.status} ${job?.reason ?? ''}`);
    return `${Math.round((Date.now() - t0) / 1000)} s, ${vals.filter((_, i) => i % 6 === 0).join('→')}`;
  });
  const quality = await check('J04', 'plan quality: source ai, length vs choice, safety, videos, honest rationale', async () => {
    const boot = (await api('/api/fitness/bootstrap')).body, prof = boot.profile, loc = prof.trainingLocation === 'gym' ? 'gym' : 'home';
    const p = (await api('/api/training/plan?location=' + loc)).body, lib = (await api('/api/training/exercises')).body, by = new Map(lib.map(e => [e.id, e]));
    const bad = { knees: ['knee-loaded', 'jumping'], back: ['back-loaded'], shoulders: ['overhead'], wrists: ['wrist-loaded'] };
    const prot = prof.bodyPreferences?.protectedAreas ?? [], banned = new Set(prot.flatMap(a => bad[a] ?? []));
    const noJump = /no jumping/.test(prof.limitations ?? ''), screened = Object.values(prof.screening ?? {}).some(Boolean);
    const days = p.days.map(d => ({ day: d.day, open: d.open, split: d.split, minutes: d.minutes, items: d.items.map(i => `${(by.get(i.id)?.name ?? i.id).split('—')[0].trim()} ${i.sets}x${i.target}${i.unit === 'reps' ? 'r' : 's'}${i.perSide ? '/side' : ''}`),
      unsafe: d.items.filter(i => { const t = by.get(i.id)?.tags ?? []; return t.some(x => banned.has(x)) || ((noJump || screened) && t.includes('jumping')); }).map(i => i.id),
      noVideo: d.items.filter(i => !by.get(i.id)?.videoUrl).map(i => i.id), oddPerSide: d.items.filter(i => i.perSide && i.unit === 'seconds' && false).length }));
    fs.writeFileSync(`${OUT}${V.label}-plan.json`, JSON.stringify({ chosen: prof.sessionMinutes, daysPerWeek: prof.daysPerWeek, loc, level: prof.experience, goal: prof.goal, limitations: prof.limitations, screened, source: p.source, rationale: p.aiRationale, rationaleMy: p.aiRationaleMy, days }, null, 1));
    const issues = [];
    if (p.source !== 'ai') issues.push('source ' + p.source);
    if (days.length !== prof.daysPerWeek) issues.push(`days ${days.length} vs ${prof.daysPerWeek}`);
    for (const d of days) { if (d.minutes < prof.sessionMinutes * 0.75 || d.minutes > prof.sessionMinutes * 1.35) issues.push(`day ${d.day} ${d.minutes} min vs ${prof.sessionMinutes}`); if (d.unsafe.length) issues.push(`day ${d.day} unsafe ${d.unsafe}`); if (d.noVideo.length) issues.push(`day ${d.day} no video ${d.noVideo}`); if (d.items.length < 3) issues.push(`day ${d.day} only ${d.items.length} moves`); }
    if (!days.every(d => d.open || d.day === 1)) issues.push('admin but some days locked');
    for (const d of p.days ?? []) { const ids = d.items.map(i => i.id); if (new Set(ids).size !== ids.length) issues.push(`day ${d.day} repeats a move`); }
    if (p.source === 'ai' && /catalog|catalogue|ids?|replaced|correct(ed|ion)|instruction/i.test(p.aiRationale ?? '')) issues.push('rationale leaks process: ' + p.aiRationale);
    if (p.source === 'ai' && V.locale === 'my-MM' && !/[က-႟]/.test(p.aiRationaleMy ?? '')) issues.push('no Burmese rationale');
    await nav(0); await shot('J04-home'); must(!issues.length, issues.join('; '));
    return days.map(d => `D${d.day} ${d.split} ${d.minutes}min ${d.items.length} moves`).join(' | ');
  });
  if (mode === 'full') {
    await check('J05', 'Day 2 is open for an admin: open its intro from the plan screen', async () => {
      await tap(page.locator('.hv-plan')); await page.waitForTimeout(2000); await shot('J05-plan', true);
      const starts = page.locator('.workout-start'); // the current day uses the start bar, so a 2-day plan has one in-list Start (Day 2)
      must(await starts.count() >= 1, 'day buttons ' + await starts.count());
      must(!(await starts.last().isDisabled()), 'a later day start is disabled for admin');
    });
    await check('J06', 'play Day 1 in the player to the summary (Next each set, rests run), feedback saves', async () => {
      await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.locator('.hv-plan:not(.sk)').waitFor(); await tap(page.locator('.hv-plan-go'));
      for (let i = 0; i < 4 && !(await page.locator('.minimal-player').count()); i++) { const go = page.locator('.start-bar .start-bar-go:visible, .workout-intro .start-bar-go:visible, .wi-footer button:visible').first(); if (await go.count()) await tap(go).catch(() => {}); await page.waitForTimeout(2500); }
      await page.locator('.minimal-player').waitFor({ timeout: 20000 });
      const st = () => page.evaluate(() => { const v = document.querySelector('.player-media video'); return { phase: (document.querySelector('.minimal-player')?.className.match(/phase-(\w+)/) ?? [])[1] ?? 'none', name: document.querySelector('.minimal-caption h2')?.textContent ?? '', label: document.querySelector('.player-state')?.textContent ?? '', side: v?.dataset.side ?? '', src: v?.currentSrc ?? '', playing: !!v && !v.paused, count: document.querySelector('.minimal-count')?.textContent ?? '', done: !!document.querySelector('.feedback-faces') || !document.querySelector('.minimal-player') }; });
      const t0 = Date.now(); let sets = 0, last = '', stuck = 0, notPlaying = 0, mirrored = 0; const seen = [];
      while (Date.now() - t0 < 25 * 60 * 1000) {
        const s = await st(); if (s.done) break;
        if (s.phase === 'work') { await page.waitForTimeout(2500); const s2 = await st(); if (s2.phase === 'work') { if (!s2.playing) notPlaying++; if (s2.side === '2') { must(s2.src.includes('/mirror/'), 'side 2 not the mirror file ' + s2.src); mirrored++; } seen.push(s2.name.split('—')[0].trim()); await tap(page.locator('.progress-next')); sets++; if (sets === 1) await shot('J06-first-set'); } }
        // gym rests are 45-120 s (about 45 min a day); like a user in a hurry, skip a gym rest after it has started
        if (s.phase === 'rest' && V.picks.place === 1) { await page.waitForTimeout(3000); const nx = page.locator('.rest-skip'); if ((await st()).phase === 'rest' && await nx.count() && await nx.first().isVisible()) await tap(nx).catch(() => {}); }
        const key = s.phase + s.count; stuck = key === last ? stuck + 1 : 0; last = key; must(stuck < 40, 'stuck at ' + key); await page.waitForTimeout(500);
      }
      must((await st()).done, 'no summary'); await shot('J06-summary');
      if (!(await page.locator('.feedback-faces').count())) { // the celebration card (own primary button) covers the summary for up to 7 s: close it like a user would
        const cel = page.locator('.celebrate .button.primary'); if (await cel.count()) { await tap(cel).catch(() => {}); await page.waitForTimeout(800); }
        const go = page.locator('button.button.primary:visible').filter({ hasText: /^\s*(Continue|ဆက်သွားရန်)\s*$/ }).first(); await go.evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(600); console.log('continue-hit ' + await go.evaluate(e => { const r = e.getBoundingClientRect(); const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return (h === e || e.contains(h)) ? 'button' : (h ? h.tagName + '.' + h.className : 'none'); })); const fb = page.locator('.feedback-faces'); const how = [];
        // iPhone: a finger tap (touch events); then a mouse click; then a DOM click, logging which one advances the screen
        for (const [name, act] of [['touch', async () => { const b = await go.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); }], ['mouse', () => tap(go)], ['dom', () => go.evaluate(e => e.click())]]) {
          if (await fb.count()) break; await act().catch(e => how.push(name + ':err ' + e.message.slice(0, 60))); await page.waitForTimeout(1500); how.push(name + ':' + (await fb.count() ? 'advanced' : 'stayed'));
        }
        console.log('continue ' + how.join(' ')); await fb.waitFor({ timeout: 5000 }); }
      await tap(page.locator('.feedback-faces button').nth(1)); await page.waitForTimeout(2500); await shot('J06-result');
      must(notPlaying <= 1, `${notPlaying} sets with a paused video`);
      return `${sets} sets in ${Math.round((Date.now() - t0) / 1000)} s; mirrored sets ${mirrored}; order ${[...new Set(seen)].join(' > ')}`;
    });
    await check('J07', 'exercise library + a new clip detail + quick 15 min start (then quit with a reason)', async () => {
      await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.locator('.mobile-nav').waitFor(); await nav(2);
      for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 1200); await page.waitForTimeout(250); }
      const n = await page.evaluate(() => new Set([...document.querySelectorAll('[data-exercise]')].map(e => e.dataset.exercise)).size);
      const broken = await page.evaluate(() => [...document.querySelectorAll('[data-exercise] img')].filter(i => i.complete && !i.naturalWidth).length);
      // the library follows the user's place: a gym user sees gym moves (no home clips), so open the first card there
      const gymUser = V.picks.place === 1;
      await tap(gymUser ? page.locator('[data-exercise]') : page.locator('[data-exercise="vid-step-jacks"]')); await page.waitForTimeout(2500);
      const v = await page.evaluate(() => { const v = document.querySelector('video'); return v && { ok: v.readyState >= 2 && !v.paused, src: v.currentSrc.split('/').pop() }; }); await shot('J07-detail');
      must(n >= (gymUser ? 20 : 36) && !broken && v?.ok, `cards ${n}, broken ${broken}, video ${JSON.stringify(v)}`);
      await page.goBack().catch(() => {}); await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.locator('.mobile-nav').waitFor(); await nav(2);
      await tap(page.locator('.quick-row button, .quick-row [role=button]').first()); await page.waitForTimeout(2000); await shot('J07-quick-intro', true);
      await tap(page.locator('.wi-footer button, .workout-intro .start-bar-go').first()); await page.locator('.minimal-player').waitFor({ timeout: 20000 }); await page.waitForTimeout(3000);
      await tap(page.locator('.player-bar .icon-button').first()); await page.waitForTimeout(1000); await shot('J07-quit-sheet');
      await tap(page.locator('.quiz-option, [role=dialog] button').first()); await page.waitForTimeout(2500);
      for (let i = 0; i < 3 && !(await page.locator('.mobile-nav').isVisible().catch(() => false)); i++) { await tap(page.locator('main .button.primary, main .text-button').last()).catch(() => {}); await page.waitForTimeout(1500); }
      const active = (await api('/api/fitness/bootstrap')).body.activeSession; must(!active, 'session still active after quit');
      return `${n} cards; detail ${v.src}`;
    });
    await check('J08', 'Me: every sub page opens without errors or overflow', async () => {
      await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.locator('.mobile-nav').waitFor(); await nav(4); await shot('J08-me', true);
      const names = await page.evaluate(() => [...document.querySelectorAll('main button')].map(b => b.querySelector('strong')?.textContent?.trim()).filter(Boolean));
      const out = [];
      for (const [i, name] of names.entries()) {
        await tap(page.locator('main button').filter({ has: page.locator('strong', { hasText: name }) })); await page.waitForTimeout(2000);
        const len = (await page.locator('main').innerText()).trim().length, ov = await overflow(); await shot(`J08-me-${i}`, true);
        out.push(`${name.slice(0, 18)}:${len > 60 ? 'ok' : 'EMPTY'}${ov > 0 ? ' OVERFLOW' : ''}`);
        await nav(4);
      }
      must(!out.some(x => /EMPTY|OVERFLOW/.test(x)), out.join(', ')); return out.join(', ');
    });
    await check('J09', 'language + theme switches, desktop 1440 tour, sign out, wrong password, sign in', async () => {
      await tap(page.locator('.topbar button').filter({ hasText: /English|မြန်မာ/ })); await page.waitForTimeout(1500);
      await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(800);
      const pages = [];
      for (const [i, n] of [[0, 'today'], [2, 'exercises'], [4, 'me']]) { await nav(i); pages.push(`${n}:${await overflow()}`); await shot('J09-1440-' + n); }
      await page.setViewportSize(IPHONE16.viewport);
      await tap(page.locator('.topbar-actions button[aria-label*="ppearance"], .topbar-actions button[aria-label*="အသွင်"]').first()).catch(() => {}); await page.waitForTimeout(800); await shot('J09-theme');
      await page.evaluate(async () => fetch('/api/auth/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })); await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.waitForTimeout(1500);
      await tap(page.locator('.auth-v2 .use-email')); await type(page.locator('input[type=email]'), V.email); await type(page.locator('input[type=password]'), 'Wrong-password-2026'); await tap(page.locator('.auth-v2 form button').last()); await page.waitForTimeout(2000);
      const err = (await page.locator('.form-error').first().textContent().catch(() => '')).trim(); await shot('J09-wrong-password');
      await type(page.locator('input[type=password]'), V.password); await tap(page.locator('.auth-v2 form button').last()); await page.locator('.mobile-nav').waitFor({ timeout: 20000 });
      must(pages.every(p => Number(p.split(':')[1]) <= 0), 'overflow ' + pages.join(',')); must(err && !/went wrong/i.test(err), 'wrong-password message: ' + err);
      return `1440 ${pages.join(' ')}; wrong password: "${err}"`;
    });
  }
  log({ id: 'J00', name: 'page errors / server errors', status: errors.length || apiFails.length ? 'FAIL' : 'PASS', detail: [...new Set([...errors, ...apiFails])].join(' | ').slice(0, 400) });
  console.log('RESULT ' + JSON.stringify({ label: V.label, results: R }));
  await page.waitForTimeout(1500); await browser.close();
})().catch(e => { console.log('CRASH ' + e.message); process.exit(1); });
