// Mytel review pack from production, ONE owned test account (iPhone 16 window, touch):
//  1. every exercise video in the live catalogue: HTTP range request + real browser playback (metadata + first frame)
//  2. exercise / video list as CSV (EN + MY names, group, place, level, video result)
//  3. clean phone screenshots of the main screens in Myanmar and English (light) for the proposal
// Writes only the owner's own nickname and a water log on that test account (so the screens show real data).
// Usage: node scripts/qa/prod-review-pack.js <email> <password> <playwright-core dir> <chrome.exe> <outDir>
const fs = require('fs');
const [email, password, pwDir, chromeExe, OUT] = process.argv.slice(2);
const { chromium } = require(pwDir); const ORIGIN = process.env.ORIGIN || 'https://fitness.aibinhdan.vn';
const csv = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
(async () => {
  const browser = await chromium.launch({ executablePath: chromeExe, headless: false, args: ['--window-size=440,1000', '--window-position=0,0', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage(); await page.bringToFront(); page.setDefaultTimeout(60000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const signIn = await page.evaluate(async ([e, p]) => (await fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: p }) })).status, [email, password]);
  console.log(JSON.stringify({ signIn }));

  // 1 + 2: catalogue and videos
  const lib = process.env.SKIP_VIDEOS ? [] : await page.evaluate(async () => (await fetch('/api/training/exercises', { cache: 'no-store' })).json());
  console.log(JSON.stringify({ exercises: lib.length, withVideo: lib.filter(e => e.videoUrl).length }));
  const rows = [];
  for (const e of lib) {
    const r = { id: e.id, en: e.name.split('—')[0].trim(), my: ((e.translations ?? []).find(x => x.locale === 'my-MM')?.name ?? '').split('—')[0].trim(), muscle: (e.primaryMuscles ?? []).join(' / '), equipment: (e.equipment ?? []).join(' / '), place: (e.equipment ?? []).every(q => q === 'body weight') ? 'Home + Gym' : 'Gym', level: e.difficulty, cms: e.cmsManaged ? 'yes' : '', video: e.videoUrl ? '' : 'no video', http: '', play: '', seconds: '', thumb: '' };
    if (e.videoUrl) {
      const res = await page.evaluate(async ([v, t]) => {
        const out = {};
        try { const h = await fetch(v, { headers: { Range: 'bytes=0-1023' } }); out.http = `${h.status} ${(h.headers.get('content-type') || '').split(';')[0]}`; } catch (err) { out.http = 'fetch failed'; }
        out.play = await new Promise(done => { const el = document.createElement('video'); el.muted = true; el.preload = 'auto'; el.playsInline = true; const to = setTimeout(() => { done({ ok: false, why: 'timeout 20s' }); el.src = ''; }, 20000);
          el.onloadeddata = () => { clearTimeout(to); done({ ok: true, s: Math.round(el.duration), w: el.videoWidth, h: el.videoHeight }); el.src = ''; };
          el.onerror = () => { clearTimeout(to); done({ ok: false, why: 'media error ' + (el.error?.code ?? '') }); }; el.src = v; });
        if (t) { try { const ti = await fetch(t, { method: 'GET' }); out.thumb = String(ti.status); } catch { out.thumb = 'fetch failed'; } }
        return out;
      }, [e.videoUrl, e.thumbnailUrl]);
      r.http = res.http; r.play = res.play.ok ? `OK ${res.play.w}x${res.play.h}` : `FAIL ${res.play.why}`; r.seconds = res.play.s ?? ''; r.thumb = res.thumb ?? 'none'; r.video = 'yes';
      if (!res.play.ok || !/^20[06]/.test(res.http)) console.log(JSON.stringify({ problem: e.id, ...res }));
    }
    rows.push(r);
  }
  const head = ['id', 'name_en', 'name_my', 'main_muscles', 'equipment', 'place', 'level', 'added_in_cms', 'has_video', 'http_range', 'browser_playback', 'video_seconds', 'thumbnail_http'];
  if (lib.length) fs.writeFileSync(OUT + 'exercise-video-list.csv', '﻿' + [head.join(','), ...rows.map(r => [r.id, r.en, r.my, r.muscle, r.equipment, r.place, r.level, r.cms, r.video, r.http, r.play, r.seconds, r.thumb].map(csv).join(','))].join('\n'));
  const vids = rows.filter(r => r.video === 'yes');
  const summary = { exercises: rows.length, withVideo: vids.length, playOk: vids.filter(r => r.play.startsWith('OK')).length, playFail: vids.filter(r => !r.play.startsWith('OK')).map(r => r.id), thumbFail: vids.filter(r => r.thumb && !/^20/.test(r.thumb) && r.thumb !== 'none').map(r => r.id) };
  console.log(JSON.stringify(summary)); if (lib.length) fs.writeFileSync(OUT + 'video-check.json', JSON.stringify(summary, null, 1));

  if (process.env.SKIP_SHOTS) { await browser.close(); return; }
  // 3: screenshots (real data on the owner's own test account)
  await page.evaluate(async () => { await fetch('/api/training/prefs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nickname: 'Mya' }) }); await fetch('/api/auth/update-user', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Mya Thandar' }) });
    const w = await (await fetch('/api/training/water', { cache: 'no-store' })).json();
    for (let ml = w.totalMl; ml < 1250; ml += 250) await fetch('/api/training/water', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ml: 250 }) }); });
  const tap = async loc => { await loc.first().waitFor(); await loc.first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); const b = await loc.first().boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  const shot = async name => { await page.waitForTimeout(1600); await page.screenshot({ path: `${OUT}screens/${name}.png` }); console.log('shot ' + name); };
  fs.mkdirSync(OUT + 'screens', { recursive: true });
  for (const [loc, L] of [['en', 'en'], ['my-MM', 'my']]) {
    await page.evaluate(l => { localStorage.setItem('mingalar-locale', l); localStorage.setItem('mingalar-theme', 'light'); localStorage.setItem('mingalar-location', 'home'); }, loc);
    await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' }); await page.locator('.mobile-nav button').first().waitFor();
    await shot(`${L}-01-today`);
    await page.evaluate(() => scrollTo(0, document.querySelectorAll('.ds-today .ds-section-title')[0].getBoundingClientRect().top + scrollY - 16)); await shot(`${L}-02-today-stats`);
    await tap(page.locator('.mobile-nav button').nth(1)); await page.evaluate(() => scrollTo(0, 0)); await shot(`${L}-03-workouts`);
    await page.evaluate(() => scrollTo(0, document.querySelectorAll('.ds-area')[1].getBoundingClientRect().top + scrollY - 16)); await shot(`${L}-04-categories`);
    await tap(page.locator('.ds-cat').nth(0)); await page.locator('.wi-exercises li').first().waitFor().catch(() => {}); await page.evaluate(() => scrollTo(0, 0)); await shot(`${L}-05-intro`);
    await page.evaluate(() => scrollTo(0, document.querySelector('.wi-shuffle').getBoundingClientRect().top + scrollY - 2)); await shot(`${L}-06-intro-moves`);
    await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' }); await page.locator('.mobile-nav button').first().waitFor(); await page.waitForTimeout(600);
    await tap(page.locator('.mobile-nav button').nth(1)); await page.waitForTimeout(800);
    await page.locator('.ds-library-disclosure summary').evaluate(e => e.click()); await page.waitForTimeout(700);
    await page.evaluate(() => scrollTo(0, document.querySelector('.ds-library-disclosure').getBoundingClientRect().top + scrollY - 16)); await shot(`${L}-07-library`);
    await tap(page.locator('.ds-library-disclosure .media-card')); await page.waitForTimeout(1500); await page.evaluate(() => scrollTo(0, 0)); await shot(`${L}-08-exercise`);
    await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' }); await page.locator('.mobile-nav button').first().waitFor(); await page.waitForTimeout(600);
    await tap(page.locator('.mobile-nav button').nth(2)); await shot(`${L}-09-progress`);
    await tap(page.locator('.mobile-nav button').nth(3)); await shot(`${L}-10-me`);
  }
  await page.evaluate(() => { localStorage.setItem('mingalar-locale', 'en'); });
  console.log(JSON.stringify({ errors })); await browser.close();
})().catch(e => { console.log('CRASH', e.message.split('\n')[0]); process.exit(1); });
