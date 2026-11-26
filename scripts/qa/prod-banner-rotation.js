// Production check that a "Workouts for you" banner changes after a workout, on ONE owned test account (iPhone 16,
// touch, visible window): read the Cardio banner moves, play that workout (2 sets each so one-sided moves do both sides, Next on every set), finish, then
// read the banner again; the moves just done must be replaced. Usage: node scripts/qa/prod-banner-rotation.js
// <email> <password> <playwright-core dir> <chrome.exe> <outDir>
const [email, password, pwDir, chromeExe, OUT] = process.argv.slice(2);
const { chromium } = require(pwDir); const ORIGIN = process.env.ORIGIN || 'https://fitness.aibinhdan.vn';
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: false, args: ['--window-size=440,1000', '--window-position=0,0'] });
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage(); await page.bringToFront(); page.setDefaultTimeout(30000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const tapEl = async loc => { await loc.first().waitFor({ timeout: 20000 }); await loc.first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(500); const b = await loc.first().boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.evaluate(async ([email, password]) => { await fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) }); localStorage.setItem('mingalar-location', 'home'); localStorage.setItem('mingalar-locale', 'en'); localStorage.setItem('mingalar-theme', 'light'); }, [email, password]);
  const plan = () => page.evaluate(async () => (await (await fetch('/api/training/quick-plan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ focus: 'cardio', minutes: 15, location: 'home' }) })).json()).items.map(i => i.id));
  const before = await plan(); console.log('before', JSON.stringify(before));
  // play exactly these moves, 1 set each (a free workout like the banner's Start, kept short for the test)
  const made = await page.evaluate(async ids => { const r = await fetch('/api/training/free', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'QA cardio rotation', location: 'home', exercises: ids.map(id => ({ exerciseId: id, sets: 2, reps: 10, restSeconds: 10, targetKg: 0, timed: true })) }) }); return r.json(); }, before);
  console.log('session', JSON.stringify(made).slice(0, 200));
  await page.reload({ waitUntil: 'domcontentloaded' }); await tapEl(page.locator('.hv-plan')); await page.waitForTimeout(1500); await tapEl(page.locator('.start-bar-go'));
  for (let i = 0; i < 300; i++) { if (await page.getByText(/^(Workout summary|လေ့ကျင့်မှု အနှစ်ချုပ်)$/).count()) break;
    for (const sel of ['.progress-next:not(.rest-skip)', '.rest-skip']) { const b = page.locator(sel); if (await b.count() && await b.first().isVisible()) { await tapEl(b).catch(() => {}); break; } }
    await page.waitForTimeout(1200); }
  await page.screenshot({ path: OUT + 'rotation-summary.png' });
  const sets = await page.evaluate(async id => (await (await fetch('/api/training/sessions/' + id)).json()).sets.map(x => x.exerciseId + (x.completed ? '' : ':not-completed')), made.id);
  console.log('logged sets', JSON.stringify(sets), 'missing', JSON.stringify(before.filter(id => !sets.some(x => x.startsWith(id)))));
  const after = await plan(); console.log('after', JSON.stringify(after));
  const same = after.filter(id => before.includes(id)); console.log('repeated', JSON.stringify(same), 'RESULT', same.length === 0 ? 'PASS' : same.length < before.length ? 'PARTIAL' : 'FAIL');
  console.log('errors', JSON.stringify(errors)); await browser.close();
})().catch(e => { console.log('CRASH', e.message.split('\n')[0]); process.exit(1); });
