// Builds proposal boards (1920x1080 @2x PNG) from the phone screenshots of prod-review-pack.js: three phones per
// board in a simple frame, a headline and one caption per phone. Local only, no network.
// Usage: node scripts/qa/proposal-boards.js <playwright-core dir> <chrome.exe> <packDir>
const fs = require('fs'), path = require('path');
const [pwDir, chromeExe, DIR] = process.argv.slice(2);
const { chromium } = require(pwDir);
const boards = [
  { file: '01-navigation', kicker: 'Clearer, simpler navigation', title: 'Four tabs. The next workout is one tap away.', shots: [['en-01-today', 'Today: your plan day, one clear action'], ['en-03-workouts', 'Workouts: home or gym, choose your level'], ['en-09-progress', 'Progress: streak, records and charts']] },
  { file: '02-categories', kicker: 'Organised categories and labels', title: 'Workouts grouped by body area, named by the muscles they train.', shots: [['en-04-categories', 'Upper body, lower body, core and cardio'], ['en-05-intro', 'Pick length and intensity before you start'], ['en-06-intro-moves', 'Every move with video, sets and rest']] },
  { file: '03-variety', kicker: 'Less repetition, more choice', title: 'Moves change every day, after each workout, or with one tap.', shots: [['en-06-intro-moves', '"Change moves" swaps in different exercises'], ['en-07-library', 'Exercise library: search by name, level, equipment'], ['en-02-today-stats', 'New picks for you every day']] },
  { file: '04-myanmar', kicker: 'Myanmar first', title: 'Myanmar Unicode first, English one tap away.', shots: [['my-01-today', 'ယနေ့ (Today)'], ['my-03-workouts', 'လေ့ကျင့်ခန်း (Workouts)'], ['my-05-intro', 'Workout preview in Myanmar']] },
  { file: '05-daily', kicker: 'Daily habits', title: 'Water, streak and weekly progress at a glance.', shots: [['my-02-today-stats', 'Rings fill as you drink, train and keep your streak'], ['en-10-me', 'Me: body data, goals, inbox, settings'], ['my-09-progress', 'Progress in Myanmar']] },
];
const img = n => 'data:image/png;base64,' + fs.readFileSync(path.join(DIR, 'screens', n + '.png')).toString('base64');
const html = b => `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1920px;height:1080px;background:#f6f7f9;font-family:'Segoe UI','Noto Sans Myanmar',system-ui,sans-serif;color:#1c1f24;overflow:hidden}
.wrap{position:relative;height:100%;padding:72px 96px}
.k{display:inline-flex;align-items:center;gap:10px;font-size:22px;font-weight:600;color:#c2410c}
.k:before{content:"";width:28px;height:4px;border-radius:2px;background:#c2410c}
h1{margin-top:14px;font-size:46px;line-height:1.2;font-weight:700;max-width:1500px;letter-spacing:-.5px}
.row{position:absolute;left:96px;right:96px;top:250px;display:flex;justify-content:space-between;align-items:flex-start}
figure{width:520px;display:flex;flex-direction:column;align-items:center;gap:22px}
.phone{width:330px;height:715px;border-radius:52px;background:#16181c;padding:11px;box-shadow:0 30px 60px -20px rgb(16 24 40/.35),0 0 0 1px rgb(16 24 40/.08)}
.phone img{display:block;width:100%;height:100%;object-fit:cover;object-position:top;border-radius:42px}
figcaption{font-size:22px;line-height:1.4;text-align:center;color:#3d4450;max-width:420px}
.brand{position:absolute;right:96px;top:72px;font-size:22px;font-weight:700;color:#1c1f24}.brand b{color:#c2410c}
</style></head><body><div class="wrap"><div class="brand">Mingalar <b>Fit</b></div><div class="k">${b.kicker}</div><h1>${b.title}</h1>
<div class="row">${b.shots.map(([n, c]) => `<figure><div class="phone"><img src="${img(n)}"></div><figcaption>${c}</figcaption></figure>`).join('')}</div></div></body></html>`;
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  fs.mkdirSync(path.join(DIR, 'boards'), { recursive: true });
  for (const b of boards) { await page.setContent(html(b), { waitUntil: 'load' }); await page.waitForTimeout(300); await page.screenshot({ path: path.join(DIR, 'boards', b.file + '.png') }); console.log('board ' + b.file); }
  await browser.close();
})().catch(e => { console.log('CRASH', e.message.split('\n')[0]); process.exit(1); });
