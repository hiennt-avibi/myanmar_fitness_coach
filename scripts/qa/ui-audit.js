// UI audit: full-page screenshots of the main screens on ONE owned test account (iPhone 16, touch) in my-MM and en,
// light theme, plus element counts that show visual noise (notes, cards, distinct font families, colours).
// Usage: node scripts/qa/ui-audit.js <email> <password> <playwright-core dir> <chrome.exe> <outDir>
const fs = require('fs');
const [email, password, pwDir, chromeExe, OUT] = process.argv.slice(2);
const { chromium } = require(pwDir); const ORIGIN = process.env.ORIGIN || 'https://fitness.aibinhdan.vn';
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: false, args: ['--window-size=440,1000', '--window-position=0,0'] });
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage(); await page.bringToFront(); page.setDefaultTimeout(Number(process.env.QA_TIMEOUT || 30000));
  const R = [];
  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.evaluate(async ([e, p]) => fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: p }) }), [email, password]);
  const stats = () => page.evaluate(() => {
    const vis = [...document.querySelectorAll('main *, .app-shell *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height; });
    const fonts = new Set(vis.map(e => getComputedStyle(e).fontFamily.split(',')[0].trim()));
    const sizes = new Set(vis.filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => getComputedStyle(e).fontSize));
    const radii = new Set(vis.map(e => getComputedStyle(e).borderTopLeftRadius).filter(r => r !== '0px'));
    const grads = vis.filter(e => getComputedStyle(e).backgroundImage.includes('gradient')).length;
    return { height: document.documentElement.scrollHeight, fonts: [...fonts], fontSizes: [...sizes].sort((a, b) => parseFloat(a) - parseFloat(b)), radii: radii.size, gradients: grads, notes: document.querySelectorAll('.coach-warn,.explain-box,.bee-tip').length, buttons: document.querySelectorAll('button').length, overflowX: document.documentElement.scrollWidth > innerWidth };
  });
  const shot = async (name) => { await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}${name}.png`, fullPage: true }); R.push({ name, ...(await stats()) }); console.log(JSON.stringify(R.at(-1))); };
  const tab = async i => { const b = page.locator('.mobile-nav button').nth(i); await b.waitFor(); const bb = await b.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
  for (const locale of ['my-MM', 'en']) {
    await page.evaluate(l => { localStorage.setItem('mingalar-locale', l); localStorage.setItem('mingalar-theme', 'light'); }, locale);
    await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.locator('.mobile-nav button').first().waitFor();
    const L = locale === 'en' ? 'en' : 'my';
    await shot(`${L}-1-home`);
    await tab(1); await shot(`${L}-2-discover`);
    if ((await page.locator('.mobile-nav button').count()) > 3) { await tab(2); await shot(`${L}-3-progress`); await tab(3); } else await tab(2);
    await shot(`${L}-3-me`);
    await tab(0); await page.waitForTimeout(1000);
    const banner = page.locator('.ds-cat, .hv-banner').first(); if (await banner.count()) { await banner.evaluate(e => e.scrollIntoView({ block: 'center' })); const bb = await banner.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.locator('.wi-exercises li').first().waitFor().catch(() => {}); await shot(`${L}-4-workout-intro`); }
  }
  await page.evaluate(() => localStorage.setItem('mingalar-locale', 'en'));
  fs.writeFileSync(OUT + 'audit.json', JSON.stringify(R, null, 1)); await browser.close();
})().catch(async e => { try { await require(pwDir) && null; } catch { /* ignore */ } console.log('CRASH', e.message.split('\n')[0]); process.exit(1); });
