// Render one design frame at a time. The overview page holds 143 iframes and hangs if they all paint.
// Usage: node scripts/qa/design-frame.cjs <playwright-core-directory> <chrome.exe> [screenId...]
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.argv[2]);

const chrome = process.argv[3];
const only = process.argv.slice(4);
const overview = path.resolve('docs/design/mingalar-fit-overview/index.html');
const out = path.resolve('output/playwright/design');
const htmlDir = path.join(out, 'html');
fs.mkdirSync(htmlDir, { recursive: true });

const LISTED = ['signin', 'plan', 'planMusic', 'planDay', 'planDayNext', 'planEdit', 'routines', 'wkQ', 'wkQsec', 'wkIntro', 'water3', 'profile', 'profileRisk', 'settings', 'me', 'ob4', 'ob1', 'ob5', 'ob6', 'ob8', 'ob10', 'ob19', 'ob12', 'ob18', 'obMake'];

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

(async () => {
  const browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ['--force-device-scale-factor=1', '--hide-scrollbars'],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const ids = [];
      const meta = {};
      const full = {};
      Object.defineProperty(HTMLIFrameElement.prototype, 'srcdoc', {
        configurable: true,
        get() { return ''; },
        set(value) {
          const text = String(value);
          const m = text.match(/window\.__SCREEN="([^"]+)"/);
          if (!m || meta[m[1]]) return;
          const id = m[1];
          meta[id] = { kind: text.includes('window.__WKI') ? 'wire' : 'demo', so: text.includes('window.__SO=1') };
          ids.push(id);
          if (id === 'signin' || id === 'plan') full[id] = text;
        },
      });
      window.__frameIds = ids;
      window.__frameMeta = meta;
      window.__frameFull = full;
    });
    page.setDefaultTimeout(120000);
    await page.goto(pathToFileURL(overview).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    // Light copies, including onboarding, assign srcdoc only once the cell scrolls into view.
    await page.evaluate(async () => {
      const height = document.body.scrollHeight;
      for (let y = 0; y < height; y += 600) {
        scrollTo(0, y);
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      scrollTo(0, height);
    });
    await page.waitForTimeout(800);
    const captured = await page.evaluate(() => ({
      ids: window.__frameIds,
      meta: window.__frameMeta,
      signin: window.__frameFull.signin || '',
      plan: window.__frameFull.plan || '',
      cap: typeof window.__cap === 'object' && window.__cap ? Object.keys(window.__cap) : [],
    }));
    if (!captured.signin || !captured.plan) throw new Error('Missing signin or plan template. Captured: ' + captured.ids.join(','));
    fs.writeFileSync(path.join(htmlDir, 'signin.html'), captured.signin);
    fs.writeFileSync(path.join(htmlDir, 'plan.html'), captured.plan);
    fs.writeFileSync(path.join(out, 'frames.json'), JSON.stringify({ ids: captured.ids, meta: captured.meta, cap: captured.cap }, null, 2));
    await page.close();

    const demo = captured.signin;
    const wire = captured.plan;
    const wanted = only.length ? only : [...new Set([...LISTED, ...captured.ids])];
    const shot = await context.newPage();
    shot.setDefaultTimeout(60000);
    const missing = [];
    for (const id of wanted) {
      const info = captured.meta[id];
      if (!info) { missing.push(id); continue; }
      let html = info.kind === 'wire' ? wire : demo;
      const from = info.kind === 'wire' ? 'plan' : 'signin';
      html = html.replace(`window.__SCREEN="${from}"`, `window.__SCREEN="${id}"`);
      if (info.so && !html.includes('window.__SO=1')) html = html.replace(`window.__SCREEN="${id}";`, `window.__SCREEN="${id}";window.__SO=1;`);
      await shot.setContent(html, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await shot.waitForTimeout(3500);
      const file = path.join(out, `${id}.png`);
      await shot.screenshot({ path: file, animations: 'disabled' });
      const size = pngSize(file);
      if (size.w !== 390 || size.h !== 844) throw new Error(`${id} is ${size.w}x${size.h}`);
      if (id === 'ob1') {
        for (const label of ['Birth Year', 'Height', 'Weight']) {
          const tab = shot.getByRole('radio', { name: label, exact: true });
          if (await tab.count()) {
            await tab.first().click();
            await shot.waitForTimeout(800);
            const extra = path.join(out, `ob1-${label.toLowerCase().replace(' ', '-')}.png`);
            await shot.screenshot({ path: extra, animations: 'disabled' });
            const extraSize = pngSize(extra);
            if (extraSize.w !== 390 || extraSize.h !== 844) throw new Error(`${label} is ${extraSize.w}x${extraSize.h}`);
          }
        }
      }
      console.log('shot', id);
    }
    if (missing.length) console.log('missing', missing.join(','));
    console.log('PASS', wanted.length - missing.length, 'frames');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
