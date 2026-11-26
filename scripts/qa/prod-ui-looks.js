// Production look check of the v2 screens on ONE owned test account: Today, Workouts, Progress, Me and a workout
// intro, at 393 (iPhone 16, touch) and 1440 px, light/dark, my-MM/en. Viewport screenshots (what the eye sees,
// fixed nav included) after the entrance motion has settled, plus overflow / clipped-label counts.
// Usage: node scripts/qa/prod-ui-looks.js <email> <password> <playwright-core dir> <chrome.exe> <outDir>
const fs = require('fs');
const [email, password, pwDir, chromeExe, OUT] = process.argv.slice(2);
const { chromium } = require(pwDir); const ORIGIN = process.env.ORIGIN || 'https://fitness.aibinhdan.vn';
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: false, args: ['--window-size=440,1000', '--window-position=0,0'] });
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage(); await page.bringToFront(); page.setDefaultTimeout(60000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const R = []; const log = o => { R.push(o); console.log(JSON.stringify(o)); };
  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.evaluate(async ([e, p]) => fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: p }) }), [email, password]);
  const check = () => page.evaluate(() => ({ x: document.documentElement.scrollWidth > innerWidth, clipped: [...document.querySelectorAll('.mobile-nav span,.ds-cat strong,.ds-chip,.ds-stat small,.ds-list strong')].filter(s => s.scrollWidth > s.clientWidth + 1).length }));
  const tap = async loc => { await loc.first().waitFor(); await loc.first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); const b = await loc.first().boundingBox(); if (page.viewportSize().width < 800) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  for (const [w, h] of [[393, 852], [1440, 900]]) { await page.setViewportSize({ width: w, height: h });
    for (const locale of ['my-MM', 'en']) for (const theme of ['light', 'dark']) {
      if (w === 1440 && theme === 'dark' && locale === 'my-MM') continue;
      await page.evaluate(([l, t]) => { localStorage.setItem('mingalar-locale', l); localStorage.setItem('mingalar-theme', t); }, [locale, theme]);
      await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      const nav = w < 800 ? '.mobile-nav button' : '.sidebar nav button';
      await page.locator(nav).first().waitFor(); await page.waitForTimeout(1800);
      const tag = `${w}-${locale === 'en' ? 'en' : 'my'}-${theme}`;
      await page.screenshot({ path: `${OUT}${tag}-1-today.png` }); log({ tag, screen: 'today', ...(await check()) });
      await page.evaluate(() => scrollTo(0, document.querySelector('.ds-stats')?.getBoundingClientRect().top + scrollY - 80)); await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}${tag}-1b-today-stats.png` });
      await tap(page.locator(nav).nth(1)); await page.waitForTimeout(1800);
      await page.screenshot({ path: `${OUT}${tag}-2-workouts.png` }); log({ tag, screen: 'workouts', ...(await check()) });
      if (w === 393 && theme === 'light') {
        await tap(page.locator('.ds-cat')); await page.locator('.wi-exercises li').first().waitFor().catch(() => {}); await page.waitForTimeout(1200);
        await page.screenshot({ path: `${OUT}${tag}-3-intro.png` }); log({ tag, screen: 'intro', ...(await check()) });
        await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' }); await page.locator(nav).first().waitFor(); await page.waitForTimeout(800);
      }
      await tap(page.locator(nav).nth(2)); await page.waitForTimeout(1800);
      await page.screenshot({ path: `${OUT}${tag}-4-progress.png` }); log({ tag, screen: 'progress', ...(await check()) });
      await tap(page.locator(nav).nth(3)); await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}${tag}-5-me.png` }); log({ tag, screen: 'me', ...(await check()) });
    } }
  await page.evaluate(() => { localStorage.setItem('mingalar-locale', 'en'); localStorage.setItem('mingalar-theme', 'light'); });
  log({ errors }); fs.writeFileSync(OUT + 'looks.json', JSON.stringify(R, null, 1)); await browser.close();
})().catch(e => { console.log('CRASH', e.message.split('\n')[0]); process.exit(1); });
