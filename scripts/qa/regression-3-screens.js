// Full regression, part 3 (disposable preview, signed-in onboarded account from part 1): Home, Exercises library with
// the new owner clips, exercise detail video + sticky Start, quick workouts, free set start, Me, inbox, language/theme,
// then a layout matrix (3 tabs x 320/390/1440 px x light/dark x Myanmar/English): overflow, Myanmar font, page errors.
async page => {
  const origin = new URL(page.url()).origin; if (!new URL(origin).hostname.endsWith('.w.modal.host')) throw new Error('Disposable preview only');
  const OUT = 'D:/workout_fitness/output/playwright/regression/'; const R = []; const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const check = async (id, name, fn) => { try { const d = await fn(); R.push({ id, name, status: 'PASS', detail: d ?? '' }); } catch (e) { R.push({ id, name, status: 'FAIL', detail: String(e.message ?? e).slice(0, 300) }); await page.screenshot({ path: OUT + id + '-fail.png' }).catch(() => {}); } };
  const must = (c, m) => { if (!c) throw new Error(m); };
  const tab = async n => { await page.locator('.mobile-nav button').nth(n).click(); await page.waitForTimeout(1200); };
  const NEW = ['vid-front-kicks', 'vid-heel-digs', 'vid-side-steps', 'vid-side-crunch', 'vid-v-step', 'vid-knee-to-elbow', 'vid-cross-jacks', 'vid-fast-feet', 'vid-forearm-plank', 'vid-half-squat-arm-swing', 'vid-jogging-in-place', 'vid-knee-lift-kick', 'vid-knee-lift-arm-pull', 'vid-lateral-shuffle', 'vid-power-march', 'vid-standing-bicycle-crunch', 'vid-toe-touches', 'vid-step-jacks'];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { localStorage.setItem('mingalar-locale', 'en'); localStorage.setItem('mingalar-theme', 'light'); });
  await page.goto(origin + '/'); await page.locator('.mobile-nav').waitFor({ timeout: 20000 });
  await check('S01', 'Home: coach card, plan card with play, water card; +250 ml is saved', async () => {
    const before = (await page.request.get(origin + '/api/training/water').then(r => r.json())).totalMl ?? 0;
    const t0 = Date.now(); await page.locator('button:has(svg.lucide-play)').first().waitFor({ timeout: 15000 }); const planMs = Date.now() - t0;
    const add = page.getByRole('button', { name: /\+\s*250/ }).first(); must(await add.count(), 'no +250'); await add.click(); await page.waitForTimeout(1500);
    const after = (await page.request.get(origin + '/api/training/water').then(r => r.json())).totalMl ?? 0;
    await page.screenshot({ path: OUT + 'S01-home.png' });
    must(after >= before + 250, `water ${before} -> ${after}`); return `water ${before} -> ${after} ml; plan card ready after ${planMs} ms`;
  });
  await check('S02', 'Exercises: library lists the new clips with loaded posters', async () => {
    await tab(2); await page.waitForTimeout(1500);
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 1500); await page.waitForTimeout(300); }
    const ids = await page.evaluate(() => [...document.querySelectorAll('[data-exercise]')].map(e => e.getAttribute('data-exercise')));
    const missing = NEW.filter(id => !ids.includes(id)); must(!missing.length, 'missing ' + missing.join(','));
    const broken = await page.evaluate(ids => ids.map(id => document.querySelector(`[data-exercise="${id}"] img`)).filter(i => i && !(i.complete && i.naturalWidth > 0)).length, NEW);
    must(!broken, broken + ' posters not loaded'); await page.screenshot({ path: OUT + 'S02-library.png' });
    return `${ids.length} cards`;
  });
  await check('S03', 'Quick workouts 15 / 20 / 30 min are offered', async () => {
    const txt = (await page.locator('.quick-row').first().textContent()) ?? ''; must(/15/.test(txt) && /20/.test(txt) && /30/.test(txt), 'quick row: ' + txt.slice(0, 80));
  });
  await check('S04', 'Exercise detail (side crunch): video plays, Start bar stays visible after scrolling', async () => {
    await page.locator('[data-exercise="vid-side-crunch"]').first().click(); await page.waitForTimeout(2500);
    const v = await page.evaluate(() => { const v = document.querySelector('video'); return v ? { src: v.currentSrc, ready: v.readyState } : null; });
    must(v && /vid-side-crunch/.test(v.src) && v.ready >= 2, 'video ' + JSON.stringify(v));
    await page.mouse.wheel(0, 2000); await page.waitForTimeout(500);
    const bar = await page.locator('.start-bar-go').boundingBox(); must(bar && bar.y + bar.height <= 844 && bar.y > 500, 'start bar ' + JSON.stringify(bar));
    await page.screenshot({ path: OUT + 'S04-detail.png' }); return v.src.split('/').slice(-2).join('/');
  });
  await check('S05', 'Free set from the detail page opens the player (then ended)', async () => {
    await page.locator('.start-bar-go').click(); await page.locator('.minimal-player').waitFor({ timeout: 20000 });
    await page.screenshot({ path: OUT + 'S05-free-player.png' });
    const boot = await page.request.get(origin + '/api/fitness/bootstrap').then(r => r.json()); must(boot.activeSession?.id, 'no active session');
    let end;
    for (let k = 0; k < 4; k++) { const s = await page.request.get(origin + '/api/training/sessions/' + boot.activeSession.id).then(r => r.json()); end = await page.request.post(origin + '/api/training/sessions/' + boot.activeSession.id + '/action', { headers: { Origin: origin }, data: { actionId: 'qa-abandon-' + Date.now() + k, revision: s.revision ?? 0, kind: 'abandon', confirm: true } }); if (end.ok()) break; await page.waitForTimeout(800); }
    must(end.ok(), 'abandon ' + end.status() + ' ' + (await end.text()).slice(0, 120)); await page.goto(origin + '/'); await page.locator('.mobile-nav').waitFor();
    return 'abandoned ' + boot.activeSession.id;
  });
  await check('S06', 'Me tab, goals/progress links, inbox opens', async () => {
    await tab(4); const text = await page.locator('main').textContent(); must(text.length > 50, 'empty me');
    await page.screenshot({ path: OUT + 'S06-me.png', fullPage: true });
    await page.locator('.topbar-actions .icon-button').first().click(); await page.waitForTimeout(1500);
    await page.screenshot({ path: OUT + 'S06-inbox.png' }); must(await page.locator('main').textContent().then(t => t.length > 10), 'empty inbox view');
  });
  // layout matrix
  const issues = []; let cases = 0;
  for (const locale of ['my-MM', 'en']) for (const theme of ['light', 'dark']) {
    await page.evaluate(([l, t]) => { localStorage.setItem('mingalar-locale', l); localStorage.setItem('mingalar-theme', t); }, [locale, theme]);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: width > 800 ? 900 : 844 }); await page.goto(origin + '/'); await page.waitForTimeout(1800);
      for (const [n, name] of [[0, 'home'], [2, 'exercises'], [4, 'me']]) {
        if (width > 800) await page.locator('.sidebar nav button').nth(n).click(); else await page.locator('.mobile-nav button').nth(n).click();
        await page.waitForTimeout(1200); cases++;
        const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, dark: document.documentElement.dataset.theme ?? '', lang: document.documentElement.lang, font: document.fonts.check('16px "Noto Sans Myanmar"', 'မင်္ဂလာ') }));
        if (m.sw > m.iw + 1) issues.push(`${name} ${width}px ${locale} ${theme}: overflow ${m.sw}>${m.iw}`);
        if (locale === 'my-MM' && !m.font) issues.push(`${name} ${width}px: Myanmar font not loaded`);
        if ((width === 390 || width === 1440) && name === 'home') await page.screenshot({ path: `${OUT}L-${name}-${width}-${locale}-${theme}.png` });
      }
    }
  }
  R.push({ id: 'S07', name: `layout matrix (${cases} cases): no horizontal overflow, Myanmar font loaded`, status: issues.length ? 'FAIL' : 'PASS', detail: issues.join(' | ').slice(0, 600) });
  R.push({ id: 'S00', name: 'page errors during part 3', status: errors.length ? 'FAIL' : 'PASS', detail: [...new Set(errors)].join(' | ').slice(0, 300) });
  return { results: R };
}
