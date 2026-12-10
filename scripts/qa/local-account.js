// Local only: create (or sign in) a synthetic test account and finish the intake through the real API, so UI checks
// can run against a local dev server. Usage: node scripts/qa/local-account.js <origin> <email> <password> <home|gym> <playwright-core dir> <chrome.exe>
const [origin, email, password, place, pwDir, chromeExe] = process.argv.slice(2);
const { chromium } = require(pwDir);
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: true });
  const page = await browser.newPage(); await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  const out = await page.evaluate(async ([email, password, place]) => {
    const post = (p, b) => fetch(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    let r = await post('/api/auth/sign-up/email', { email, password, name: 'Local QA' });
    if (!r.ok) r = await post('/api/auth/sign-in/email', { email, password });
    const intake = { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: place === 'gym' ? ['body weight', 'machine', 'dumbbell', 'cable'] : ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 68, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: place, sessionMinutes: 20, weightGoal: 'maintain',
      bodyPreferences: { focusAreas: ['full'], waistGoal: 'maintain', gluteGoal: 'maintain', currentWaist: 'unsure', currentGlutes: 'unsure', protectedAreas: [] }, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false };
    const i = await post('/api/training/intake', intake);
    return { auth: r.status, intake: i.status, body: i.ok ? '' : (await i.text()).slice(0, 300) };
  }, [email, password, place]);
  console.log(JSON.stringify(out)); await browser.close();
})().catch(e => { console.log('CRASH', e.message.split('\n')[0]); process.exit(1); });
