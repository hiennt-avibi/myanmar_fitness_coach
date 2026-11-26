// Production check of the "Workouts for you" intro choices on ONE owned test account (iPhone 16 window, touch):
// who picked the moves (LLM or rules), "Change moves" gives different moves, Light/Hard change the dose, plus the intro
// in light/dark x my/en at 393 and 1440 px. Usage: node scripts/qa/prod-free-choice.js <email> <password> <playwright-core dir> <chrome.exe> <outDir>
const fs = require('fs');
const [email, password, pwDir, chromeExe, OUT] = process.argv.slice(2);
const { chromium } = require(pwDir); const ORIGIN = process.env.ORIGIN || 'https://fitness.aibinhdan.vn';
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: false, args: ['--window-size=440,1000', '--window-position=0,0'] });
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage(); await page.bringToFront(); page.setDefaultTimeout(30000);
  const errors = [], api = []; let last = null;
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', async r => { if (r.url().includes('/api/training/quick-plan')) { if (r.status() >= 400) api.push(r.status()); else { try { const j = await r.json(); last = j.data ?? j; } catch { /* ignore */ } } } else if (r.status() >= 500) api.push(r.status() + ' ' + r.url()); });
  const R = []; const log = o => { R.push(o); console.log(JSON.stringify(o)); };
  const tapEl = async loc => { await loc.first().waitFor({ timeout: 20000 }); await loc.first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(400); const b = await loc.first().boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  const waitPlan = async () => { last = null; for (let i = 0; i < 60 && !last; i++) await page.waitForTimeout(250); await page.locator('.wi-exercises li').first().waitFor({ timeout: 25000 }); await page.waitForTimeout(600); return last; };
  const sum = d => d ? { picker: d.picker, overlap: d.planOverlap, min: Math.round((d.seconds ?? 0) / 60), moves: d.items.map(i => `${i.id.replace(/^(gym|vid|curated|home)-/, '')} ${i.sets}x${i.target}`) } : null;
  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  log({ step: 'sign-in', status: await page.evaluate(async ([e, p]) => (await fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: p }) })).status, [email, password]) });
  const setup = async (place, locale, theme) => { await page.evaluate(([p, l, t]) => { localStorage.setItem('mingalar-location', p); localStorage.setItem('mingalar-locale', l); localStorage.setItem('mingalar-theme', t); }, [place, locale, theme]); await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.locator('.hv-banners .hv-banner').first().waitFor(); await page.waitForTimeout(1000); };
  const open = async title => { await page.locator('.hv-banners').evaluate(e => e.scrollIntoView({ block: 'start' })); await tapEl(title ? page.locator('.hv-banner').filter({ has: page.locator('strong', { hasText: new RegExp('^' + title + '$') }) }) : page.locator('.hv-banner')); return waitPlan(); };
  const cases = { gym: ['Arms · Biceps · Triceps', 'Legs · Glutes', 'Abs · Core', 'Cardio', 'Chest'], home: ['Full body', 'Abs · Core', 'Legs · Glutes'] };
  for (const place of ['gym', 'home']) for (const title of cases[place]) {
    await setup(place, 'en', 'light');
    const first = sum(await open(title));
    await tapEl(page.locator('.wi-shuffle button')); const shuffled = sum(await waitPlan());
    const changed = first && shuffled ? shuffled.moves.filter(m => !first.moves.some(x => x.split(' ')[0] === m.split(' ')[0])).length : 0;
    await tapEl(page.locator('.wi-intensity button').nth(0)); const light = sum(await waitPlan());
    await tapEl(page.locator('.wi-intensity button').nth(2)); const hard = sum(await waitPlan());
    const aiNote = await page.locator('.wi-shuffle small').count();
    if (title === cases[place][0]) await page.screenshot({ path: `${OUT}${place}-${title.replace(/\W+/g, '')}-intro.png`, fullPage: true });
    log({ place, title, first, shuffled, changedAfterShuffle: changed, light: light && { min: light.min, sets: light.moves.map(m => m.split(' ')[1]) }, hard: hard && { min: hard.min, sets: hard.moves.map(m => m.split(' ')[1]) }, aiNoteShown: aiNote > 0 });
  }
  // looks of the intro with the new controls
  for (const [w, h] of [[393, 852], [1440, 900]]) { await page.setViewportSize({ width: w, height: h });
    for (const locale of ['my-MM', 'en']) for (const theme of ['light', 'dark']) {
      await setup('gym', locale, theme); await open('').catch(() => {});
      const over = await page.evaluate(() => ({ x: document.documentElement.scrollWidth > innerWidth, clipped: [...document.querySelectorAll('.wi-intensity strong,.wi-shuffle button')].filter(s => s.scrollWidth > s.clientWidth + 1).length }));
      await page.screenshot({ path: `${OUT}look-${w}-${locale}-${theme}.png` }); log({ look: `${w} ${locale} ${theme}`, ...over });
    } }
  await page.evaluate(() => { localStorage.setItem('mingalar-locale', 'en'); localStorage.setItem('mingalar-theme', 'light'); });
  log({ errors, api }); fs.writeFileSync(OUT + 'free-choice.json', JSON.stringify(R, null, 1)); await browser.close();
})().catch(e => { console.log('CRASH', e.message.split('\n')[0]); process.exit(1); });
