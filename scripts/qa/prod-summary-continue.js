// Production repro for "summary Continue does nothing" on ONE owned test account: creates a 1-move/1-set free session,
// plays it in an iPhone 16 window, then tries touch / mouse / DOM click on Continue and logs which one opens feedback.
// Usage: node scripts/qa/prod-summary-continue.js <email> <password> <playwright-core dir> <chrome.exe> <outDir>
const [email, password, pwDir, chromeExe, OUT] = process.argv.slice(2);
const { chromium } = require(pwDir); const ORIGIN = process.env.ORIGIN || 'https://fitness.aibinhdan.vn';
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: false, args: ['--window-size=440,1000', '--window-position=0,0', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage(); await page.bringToFront(); page.setDefaultTimeout(30000);
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push('console ' + m.text().slice(0, 160)); });
  const log = (...a) => console.log(...a);
  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const r = await page.evaluate(async ([email, password]) => {
    const s = await fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const body = JSON.stringify({ name: 'QA summary', location: 'home', exercises: [{ exerciseId: 'curated-squat', sets: 1, reps: 10, restSeconds: 10, targetKg: 0, timed: true }] });
    let free = await fetch('/api/training/free', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    if (free.status === 409) { const id = (await free.clone().json()).details?.sessionId; const ses = await (await fetch('/api/training/sessions/' + id)).json();
      await fetch('/api/training/sessions/' + id + '/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ actionId: 'qa-' + Date.now(), revision: ses.revision ?? 0, kind: 'abandon', confirm: true, reason: 'later' }) });
      free = await fetch('/api/training/free', { method: 'POST', headers: { 'content-type': 'application/json' }, body }); }
    if (false) await fetch('/api/training/free', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'QA summary', location: 'home', exercises: [{ exerciseId: 'curated-squat', sets: 1, reps: 10, restSeconds: 10, targetKg: 0, timed: true }] }) });
    return { signin: s.status, free: free.status, body: (await free.text()).slice(0, 120) };
  }, [email, password]); log('setup', JSON.stringify(r));
  await page.reload({ waitUntil: 'domcontentloaded' });
  const tapEl = async (loc) => { await loc.first().waitFor({ timeout: 20000 }); await page.waitForTimeout(800); await loc.first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(500); const b = await loc.first().boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  await tapEl(page.locator('.hv-plan')); await page.waitForTimeout(1500); await tapEl(page.locator('.start-bar-go')); log('player opened');
  for (let i = 0; i < 120; i++) { // play: tap Next whenever it is there, until the summary shows
    if (await page.locator('.feedback-faces, .session-summary, .summary-stats').count() || await page.getByText(/^(Workout summary|လေ့ကျင့်မှု အနှစ်ချုပ်)$/).count()) break;
    const nx = page.locator('.progress-next'); if (await nx.count() && await nx.first().isVisible()) { await tapEl(nx); log('next'); }
    await page.waitForTimeout(1000);
  }
  await page.screenshot({ path: OUT + 'summary-continue-0.png' });
  const primaries = await page.locator('button.button.primary:visible').allInnerTexts(); log('primary buttons', JSON.stringify(primaries));
  log('celebrate open', await page.locator('.celebrate').count());
  await page.waitForTimeout(8000); log('celebrate after 8 s', await page.locator('.celebrate').count());
  const go = page.locator('button.button.primary:visible').filter({ hasText: /^\s*(Continue|ဆက်သွားရန်)\s*$/ });
  log('continue buttons', await go.count());
  const fb = page.locator('.feedback-faces'), how = [];
  for (const [name, act] of [['touch', async () => { await go.first().scrollIntoViewIfNeeded(); const b = await go.first().boundingBox(); const hit = await page.evaluate(([x, y]) => { const h = document.elementFromPoint(x, y); return h ? h.tagName + '.' + h.className + ' "' + (h.textContent || '').trim().slice(0, 20) + '"' : 'none'; }, [b.x + b.width / 2, b.y + b.height / 2]); log('hit', hit); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); }], ['mouse', async () => go.first().click()], ['dom', async () => go.first().evaluate(e => e.click())]]) {
    if (await fb.count()) break; await act().catch(e => how.push(name + ':err ' + e.message.slice(0, 80))); await page.waitForTimeout(2000); how.push(name + ':' + (await fb.count() ? 'advanced' : 'stayed'));
  }
  log('continue', how.join(' ')); await page.screenshot({ path: OUT + 'summary-continue-1.png' });
  const skip = page.locator('.quick-feedback .text-button'); if (await skip.count()) await skip.first().click();
  log('errors', JSON.stringify(errors.slice(0, 8))); await browser.close();
})().catch(e => { console.log('CRASH', e.message.split('\n')[0]); process.exit(1); });
