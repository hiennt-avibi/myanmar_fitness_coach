const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { chromium } = require('C:/Users/DELL 5470/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const origin = 'http://localhost:3000';
const out = path.resolve('output/playwright/brand-logo');
const store = 'C:/Users/DELL 5470/AppData/Local/Cursor/AgentStores/cursor_agent_stores/bc-fcbe273c-7524-4be8-8a07-e1290ef358b8/files/media/brand-logo';
fs.mkdirSync(out, { recursive: true });
try { fs.mkdirSync(store, { recursive: true }); } catch { /* store optional */ }

function save(name) {
  const src = path.join(out, name);
  try { fs.copyFileSync(src, path.join(store, name)); } catch { /* store optional */ }
}

function copyRefs() {
  const refs = [
    ['docs/brand/source/54-mark.jpg', '54-mark.jpg'],
    ['docs/brand/source/53-lockup.jpg', '53-lockup.jpg'],
    ['docs/brand/source/55-sidebar-current.png', '55-sidebar-current.png'],
  ];
  for (const [from, name] of refs) {
    fs.copyFileSync(from, path.join(out, name));
    save(name);
  }
}

function adminCreds() {
  let file = {};
  try { file = parseEnv(fs.readFileSync('.env', 'utf8')); } catch { /* optional */ }
  const username = process.env.ADMIN_USERNAME || file.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD || file.ADMIN_PASSWORD;
  if (!username || !password) return null;
  return { username, password };
}

async function login(context) {
  const res = await context.request.post(origin + '/api/auth/sign-in/demo-phone', {
    data: { phone: '0123456789' },
    headers: { origin, 'content-type': 'application/json' },
  });
  if (!res.ok()) throw new Error(`login ${res.status()} ${await res.text()}`);
}

async function boot(page, theme, locale) {
  await page.addInitScript(({ theme, locale }) => {
    localStorage.setItem('mingalar-locale', locale);
    localStorage.setItem('mingalar-theme', theme);
  }, { theme, locale });
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  if (await page.locator('.ob3').count()) throw new Error('onboarding still open');
  await page.locator('.mf-who-t').waitFor({ timeout: 45000 });
}

async function metrics(page) {
  return page.evaluate(() => {
    const lockup = document.querySelector('.sidebar .brand-lockup');
    const mark = document.querySelector('.sidebar .brand-mark-img');
    const word = document.querySelector('.sidebar .brand-wordmark');
    const small = document.querySelector('.sidebar .brand-lockup small');
    const who = document.querySelector('.mf-who-t small');
    const square = document.querySelector('.sidebar .brand-mark');
    const lr = lockup?.getBoundingClientRect();
    const fill = word ? getComputedStyle(word).color : '';
    return {
      title: document.title,
      greeting: (who?.textContent || '').trim(),
      subtitle: (small?.textContent || '').trim(),
      aria: lockup?.getAttribute('aria-label') || '',
      markSrc: mark?.getAttribute('src') || '',
      oldSquare: !!square,
      lockupW: lr ? Math.round(lr.width) : 0,
      lockupH: lr ? Math.round(lr.height) : 0,
      wordColor: fill,
      mingalarFit: /mingalar\s*fit/i.test(document.body.innerText),
    };
  });
}

(async () => {
  copyRefs();
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const notes = [];
  try {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce', deviceScaleFactor: 2 });
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      await login(context);
      await boot(page, theme, 'en');
      await page.waitForTimeout(400);
      const data = await metrics(page);
      notes.push({ screen: 'sidebar', theme, locale: 'en', w: 1366, h: 768, ...data });
      const name = `sidebar-en-${theme}-1366x768.png`;
      await page.locator('.sidebar .brand-lockup').screenshot({ path: path.join(out, `lockup-en-${theme}-1366x768.png`) });
      save(`lockup-en-${theme}-1366x768.png`);
      await page.screenshot({ path: path.join(out, name), fullPage: false });
      save(name);
      await context.close();
    }

    {
      const context = await browser.newContext({ viewport: { width: 1100, height: 768 }, reducedMotion: 'reduce', deviceScaleFactor: 2 });
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      await login(context);
      await boot(page, 'dark', 'en');
      notes.push({ screen: 'sidebar-narrow', theme: 'dark', locale: 'en', w: 1100, h: 768, ...(await metrics(page)) });
      await page.screenshot({ path: path.join(out, 'sidebar-en-dark-1100x768.png'), fullPage: false });
      save('sidebar-en-dark-1100x768.png');
      await context.close();
    }

    for (const locale of ['en', 'my-MM']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', deviceScaleFactor: 2 });
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      await login(context);
      await boot(page, 'dark', locale);
      const greeting = await page.locator('.mf-who-t small').innerText();
      notes.push({ screen: 'home-greeting', locale, theme: 'dark', title: await page.title(), greeting });
      await page.screenshot({ path: path.join(out, `home-${locale}-dark-390x844.png`), fullPage: false });
      save(`home-${locale}-dark-390x844.png`);
      await context.close();
    }

    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      await login(context);
      await boot(page, 'dark', 'en');
      await page.locator('.mobile-nav button').last().click();
      await page.locator('.me2-signout').waitFor();
      await page.locator('.me2-signout').click();
      const dialog = page.locator('.mf-signout-dialog, [role=dialog]').first();
      await dialog.waitFor();
      const signOutTitle = (await dialog.innerText()).replace(/\s+/g, ' ').trim();
      notes.push({ screen: 'sign-out', locale: 'en', signOutTitle });
      await page.screenshot({ path: path.join(out, 'signout-en-dark-390x844.png'), fullPage: false });
      save('signout-en-dark-390x844.png');
      await context.close();
    }

    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      await page.addInitScript(() => {
        localStorage.setItem('mingalar-locale', 'en');
        localStorage.setItem('mingalar-theme', 'dark');
      });
      await page.goto(origin + '/?view=profile', { waitUntil: 'domcontentloaded' });
      await page.locator('.mg-auth-logo').waitFor({ timeout: 45000 });
      const auth = await page.evaluate(() => ({
        title: document.title,
        hello: (document.querySelector('#member-login-title')?.textContent || '').trim(),
        subtitle: (document.querySelector('.mg-auth-logo i')?.textContent || '').trim(),
        aria: document.querySelector('.mg-auth-logo')?.getAttribute('aria-label') || '',
        oldSquare: !!document.querySelector('.mg-logo-m'),
        mingalarFit: /mingalar\s*fit/i.test(document.body.innerText),
      }));
      notes.push({ screen: 'auth', locale: 'en', ...auth });
      await page.screenshot({ path: path.join(out, 'auth-en-dark-390x844.png'), fullPage: false });
      save('auth-en-dark-390x844.png');
      await context.close();
    }

    {
      const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      await page.addInitScript(() => {
        localStorage.setItem('mingalar-locale', 'en');
        localStorage.setItem('mingalar-theme', 'light');
      });
      await page.goto(origin, { waitUntil: 'domcontentloaded' });
      await page.locator('.public-home, .mf-who-t, .mg-auth-logo').first().waitFor({ timeout: 45000 });
      const publicHome = await page.evaluate(() => ({
        title: document.title,
        greeting: (document.querySelector('.mf-who-t small')?.textContent || '').trim(),
        hasLockup: !!document.querySelector('.sidebar .brand-lockup'),
        subtitle: (document.querySelector('.sidebar .brand-lockup small')?.textContent || '').trim(),
      }));
      notes.push({ screen: 'public-home', ...publicHome });
      await page.screenshot({ path: path.join(out, 'public-home-en-light-1366x768.png'), fullPage: false });
      save('public-home-en-light-1366x768.png');
      await context.close();
    }

    const creds = adminCreds();
    if (creds) {
      const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      await page.addInitScript(() => localStorage.setItem('mingalar-cms-locale', 'en'));
      await page.goto(origin + '/admin', { waitUntil: 'domcontentloaded' });
      await page.locator('.admin-login').waitFor();
      await page.locator('input[autocomplete=username]').fill(creds.username);
      await page.locator('input[autocomplete=current-password]').fill(creds.password);
      await page.locator('.admin-login button').click();
      await page.locator('.ds-admin-brand').waitFor();
      const cms = await page.evaluate(() => ({
        title: document.title,
        brand: (document.querySelector('.ds-admin-brand strong')?.textContent || '').trim(),
      }));
      notes.push({ screen: 'cms', ...cms });
      await page.screenshot({ path: path.join(out, 'cms-en-1366x768.png'), fullPage: false });
      save('cms-en-1366x768.png');
      await context.close();
    } else {
      notes.push({ screen: 'cms', skipped: 'admin credentials missing' });
    }

    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(notes, null, 2));
    save('results.json');
    console.log(JSON.stringify(notes, null, 2));
  } finally {
    await browser.close();
  }
})().catch((err) => { console.error(err); process.exit(1); });
