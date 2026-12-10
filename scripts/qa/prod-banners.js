// Production check of "Workouts for you" (home + gym banner sets) on ONE owned test account, in an iPhone 16 window with
// touch: every banner opens its intro, the moves load, titles/thumbnails render; then light/dark x my/en screenshots at
// 393 and 1440 px. Usage: node scripts/qa/prod-banners.js <email> <password> <playwright-core dir> <chrome.exe> <outDir>
const fs = require('fs');
const [email, password, pwDir, chromeExe, OUT] = process.argv.slice(2);
const { chromium } = require(pwDir); const ORIGIN = process.env.ORIGIN || 'https://fitness.aibinhdan.vn';
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: false, args: ['--window-size=440,1000', '--window-position=0,0'] });
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage(); await page.bringToFront(); page.setDefaultTimeout(30000);
  const errors = [], api5 = []; page.on('pageerror', e => errors.push(e.message)); page.on('response', r => { if (r.status() >= 400 && r.url().includes('/api/training/quick-plan')) api5.push(r.status() + ' quick-plan'); if (r.status() >= 500) api5.push(r.status() + ' ' + r.url().split('/api/')[1]); });
  const R = []; const log = o => { R.push(o); console.log(JSON.stringify(o)); };
  const tapEl = async loc => { await loc.first().waitFor({ timeout: 20000 }); await loc.first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(500); const b = await loc.first().boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const s = await page.evaluate(async ([email, password]) => (await fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) })).status, [email, password]);
  log({ step: 'sign-in', status: s });
  const setup = async (place, locale, theme) => { await page.evaluate(([p, l, t]) => { localStorage.setItem('mingalar-location', p); localStorage.setItem('mingalar-locale', l); localStorage.setItem('mingalar-theme', t); }, [place, locale, theme]); await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.locator('.hv-banners .hv-banner').first().waitFor(); await page.waitForTimeout(1200); };
  for (const place of ['gym', 'home']) {
    await setup(place, 'en', 'light');
    const titles = await page.locator('.hv-banner strong').allInnerTexts(); log({ place, banners: titles });
    for (let i = 0; i < titles.length; i++) {
      if (!(await page.locator('.hv-banners').count())) await setup(place, 'en', 'light');
      await page.locator('.hv-banners').evaluate(e => e.scrollIntoView({ block: 'start' }));
      await tapEl(page.locator('.hv-banner').nth(i));
      const heading = await page.locator('.wi-hero h1').innerText().catch(() => '');
      let ok = true, moves = [], meta = '';
      try { await page.locator('.wi-exercises li').first().waitFor({ timeout: 25000 }); await page.waitForTimeout(800);
        moves = (await page.locator('.wi-row strong').allInnerTexts()).map(x => x.split('—')[0].trim()); meta = (await page.locator('.wi-meta').innerText()).replace(/\s+/g, ' ');
        const broken = await page.evaluate(() => [...document.querySelectorAll('.wi-row img')].filter(i => i.complete && !i.naturalWidth).length); if (broken) ok = false;
      } catch (e) { ok = false; meta = 'no moves: ' + e.message.split('\n')[0].slice(0, 80); }
      if (i < 2 || !ok) await page.screenshot({ path: `${OUT}${place}-intro-${i}.png` });
      if (heading !== titles[i]) ok = false;
      log({ place, banner: titles[i], heading, ok, meta, moves });
      await tapEl(page.locator('.workout-intro > .icon-button')).catch(() => {}); await page.waitForTimeout(800);
    }
  }
  // looks: banners in light/dark x my/en at phone and desktop width
  for (const [w, h] of [[393, 852], [1440, 900]]) { await page.setViewportSize({ width: w, height: h });
    for (const place of ['gym', 'home']) for (const locale of ['my-MM', 'en']) for (const theme of ['light', 'dark']) {
      await setup(place, locale, theme); await page.locator('.hv-banners').evaluate(e => e.scrollIntoView({ block: 'start' })); await page.waitForTimeout(700);
      const over = await page.evaluate(() => ({ x: document.documentElement.scrollWidth > innerWidth, clipped: [...document.querySelectorAll('.hv-banner strong')].filter(s => s.scrollWidth > s.clientWidth + 1).length }));
      await page.screenshot({ path: `${OUT}${w}-${place}-${locale}-${theme}.png` }); log({ look: `${w} ${place} ${locale} ${theme}`, ...over });
    } }
  await page.evaluate(() => { localStorage.setItem('mingalar-locale', 'en'); localStorage.setItem('mingalar-theme', 'light'); });
  log({ errors, api: api5 }); fs.writeFileSync(OUT + 'banners.json', JSON.stringify(R, null, 1)); await browser.close();
})().catch(e => { console.log('CRASH', e.message.split('\n')[0]); process.exit(1); });
