const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { chromium } = require('C:/Users/DELL 5470/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const origin = 'http://localhost:3000';
const out = path.resolve('output/playwright/cms-round6');
const store = 'C:/Users/DELL 5470/AppData/Local/Cursor/AgentStores/cursor_agent_stores/bc-fcbe273c-7524-4be8-8a07-e1290ef358b8/files/media/cms-workout-muscles';
fs.mkdirSync(out, { recursive: true });
try { fs.mkdirSync(store, { recursive: true }); } catch { /* store optional */ }

function save(name) {
  const src = path.join(out, name);
  try { fs.copyFileSync(src, path.join(store, name)); } catch { /* store optional */ }
}

function adminCreds() {
  let file = {};
  try { file = parseEnv(fs.readFileSync('.env', 'utf8')); } catch { /* optional */ }
  const username = process.env.ADMIN_USERNAME || file.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD || file.ADMIN_PASSWORD;
  if (!username || !password) throw new Error('admin credentials missing');
  return { username, password };
}

(async () => {
  const creds = adminCreds();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const notes = { secretsPrinted: false };
  let probeSectionId = '';
  let probeWorkoutId = '';
  try {
    const cms = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
    const page = await cms.newPage();
    page.setDefaultTimeout(45000);
    await page.addInitScript(() => localStorage.setItem('mingalar-cms-locale', 'vi-VN'));
    await page.goto(origin + '/admin', { waitUntil: 'domcontentloaded' });
    await page.locator('.admin-login').waitFor();
    await page.locator('input[autocomplete=username]').fill(creds.username);
    await page.locator('input[autocomplete=current-password]').fill(creds.password);
    await page.locator('.admin-login button').click();
    await page.locator('.ds-cms-tabs').waitFor();
    await page.getByRole('button', { name: 'Thêm Component' }).click();
    await page.locator('.hc-wk').first().waitFor();

    const home = await (await cms.request.get(origin + '/api/admin/sections?place=home')).json();
    notes.previewBlocks = await page.locator('.hc-auto-preview').count();
    notes.videoButtons = await page.getByRole('button', { name: /Video\s*\(/ }).count();
    const workouts = home.sections.flatMap(section => section.workouts.map(workout => ({ ...workout, sectionId: section.id, focus: section.focus, sectionMuscles: section.muscles, sectionTitle: section.titleEn })));
    const auto = workouts.find(workout => workout.mode === 'auto' && workout.status === 'published') || workouts.find(workout => workout.mode === 'auto');
    const curated = workouts.find(workout => workout.mode === 'curated' && workout.items.length > 0) || workouts.find(workout => workout.mode === 'curated');
    if (!auto || !curated) throw new Error('need both auto and curated workouts');
    notes.autoCardText = ((await page.locator(`.hc-wk[data-workout="${auto.id}"]`).innerText()) || '').replace(/\s+/g, ' ').trim();
    notes.curatedCardText = ((await page.locator(`.hc-wk[data-workout="${curated.id}"]`).innerText()) || '').replace(/\s+/g, ' ').trim();
    await page.locator(`.hc-wk[data-workout="${auto.id}"]`).scrollIntoViewIfNeeded();
    await page.locator(`.hc-wk[data-workout="${auto.id}"]`).screenshot({ path: path.join(out, 'cms-auto-card-1366x768.png') });
    save('cms-auto-card-1366x768.png');
    await page.locator(`.hc-wk[data-workout="${curated.id}"]`).scrollIntoViewIfNeeded();
    await page.locator(`.hc-wk[data-workout="${curated.id}"]`).screenshot({ path: path.join(out, 'cms-curated-card-1366x768.png') });
    save('cms-curated-card-1366x768.png');
    await page.screenshot({ path: path.join(out, 'cms-components-cards-1366x768.png') });
    save('cms-components-cards-1366x768.png');

    const parent = home.sections.find(section => {
      const keys = section.muscles || [];
      return keys.length >= 2 && keys.length <= 3 && keys.every(key => ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'].includes(key));
    }) || home.sections.find(section => (section.muscles || []).includes('chest'));
    const parentWorkout = parent?.workouts.find(workout => workout.mode === 'auto') || parent?.workouts[0];
    if (!parent || !parentWorkout) throw new Error('need a muscle-group section');
    await page.locator(`.hc-wk[data-workout="${parentWorkout.id}"]`).scrollIntoViewIfNeeded();
    await page.locator(`.hc-wk[data-workout="${parentWorkout.id}"]`).getByRole('button', { name: 'Sửa' }).click();
    await page.locator('dialog[open] .hc-workout-form').waitFor();
    const typeSelect = page.locator('.hc-workout-form label').filter({ hasText: 'Kiểu' }).locator('select');
    await typeSelect.selectOption('auto');
    const parentBox = page.locator('dialog[open] fieldset').filter({ hasText: 'Nhóm cơ của bài' });
    notes.parentTicks = await parentBox.locator('input[type=checkbox]').count();
    notes.parentLabels = ((await parentBox.innerText()) || '').replace(/\s+/g, ' ').trim();
    notes.hintInBox = /Không chọn/.test(notes.parentLabels);
    notes.hintBelow = ((await page.locator('dialog[open] .hc-workout-form p.ds-support').filter({ hasText: 'Không chọn' }).innerText()) || '').replace(/\s+/g, ' ').trim();
    await page.locator('dialog[open] .hc-workout-form').screenshot({ path: path.join(out, 'cms-edit-parent-muscles-1366x768.png') });
    save('cms-edit-parent-muscles-1366x768.png');
    await page.locator('dialog[open] .icon-button').click();
    await page.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});

    const bodyKeys = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'];
    const single = home.sections.find(section => (section.muscles || []).filter(key => bodyKeys.includes(key)).length === 1);
    const singleWorkout = single?.workouts.find(workout => workout.mode === 'auto') || single?.workouts[0];
    if (!single || !singleWorkout) throw new Error('need a single-muscle section');
    await page.locator(`.hc-wk[data-workout="${singleWorkout.id}"]`).scrollIntoViewIfNeeded();
    await page.locator(`.hc-wk[data-workout="${singleWorkout.id}"]`).getByRole('button', { name: 'Sửa' }).click();
    await page.locator('dialog[open] .hc-workout-form').waitFor();
    await typeSelect.selectOption('auto');
    notes.singleTicks = await page.locator('dialog[open] fieldset').filter({ hasText: 'Nhóm cơ của bài' }).locator('input[type=checkbox]').count();
    await page.locator('dialog[open] .hc-workout-form').screenshot({ path: path.join(out, 'cms-edit-single-muscle-1366x768.png') });
    save('cms-edit-single-muscle-1366x768.png');
    await page.locator('dialog[open] .icon-button').click();
    await page.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});

    await page.locator(`.hc-wk[data-workout="${curated.id}"]`).scrollIntoViewIfNeeded();
    await page.locator(`.hc-wk[data-workout="${curated.id}"]`).getByRole('button', { name: 'Sửa' }).click();
    await page.locator('dialog[open] .hc-workout-form').waitFor();
    await typeSelect.selectOption('curated');
    await page.locator('dialog[open] .hc-picker').waitFor();
    notes.filterOptions = await page.locator('dialog[open] select[aria-label="Nhóm cơ"] option').allTextContents();
    await page.locator('dialog[open] .hc-picker-filters').screenshot({ path: path.join(out, 'cms-edit-curated-filter-1366x768.png') });
    save('cms-edit-curated-filter-1366x768.png');
    await page.locator('dialog[open] .icon-button').click();
    await page.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});

    const full = home.sections.find(section => (section.muscles || []).includes('all') || section.focus === 'all');
    const fullWorkout = full?.workouts.find(workout => workout.mode === 'auto') || full?.workouts[0];
    if (!full || !fullWorkout) throw new Error('need a full-body section');
    await page.locator(`.hc-wk[data-workout="${fullWorkout.id}"]`).scrollIntoViewIfNeeded();
    await page.locator(`.hc-wk[data-workout="${fullWorkout.id}"]`).getByRole('button', { name: 'Sửa' }).click();
    await page.locator('dialog[open] .hc-workout-form').waitFor();
    await typeSelect.selectOption('auto');
    notes.fullTicks = await page.locator('dialog[open] fieldset').filter({ hasText: 'Nhóm cơ của bài' }).locator('input[type=checkbox]').count();
    await page.locator('dialog[open] .hc-workout-form').screenshot({ path: path.join(out, 'cms-edit-fullbody-muscles-1366x768.png') });
    save('cms-edit-fullbody-muscles-1366x768.png');
    await page.locator('dialog[open] .icon-button').click();
    await page.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});

    const created = await cms.request.post(origin + '/api/admin/sections/save', {
      data: {
        titleEn: 'Muscle shot', titleMy: 'ကြွက်သားရိုက်', muscles: ['chest', 'shoulders', 'core'],
        showOnToday: false, showOnWorkouts: true, status: 'published', place: 'home',
      },
      headers: { origin, 'content-type': 'application/json' },
    });
    if (!created.ok()) throw new Error(`create section ${created.status()}`);
    const afterCreate = await created.json();
    const probe = afterCreate.sections.find(section => section.titleEn === 'Muscle shot');
    if (!probe) throw new Error('probe section missing');
    probeSectionId = probe.id;
    const workoutRes = await cms.request.post(origin + '/api/admin/workouts/save', {
      data: {
        sectionId: probe.id, titleEn: 'Muscle shot chest', titleMy: 'ရင်ဘတ်', imageUrl: auto.imageUrl || '/images/banners/chest.webp',
        minutes: 10, mode: 'auto', status: 'published', muscles: ['chest'],
      },
      headers: { origin, 'content-type': 'application/json' },
    });
    if (!workoutRes.ok()) throw new Error(`create workout ${workoutRes.status()}`);
    const afterWorkout = await workoutRes.json();
    const probeWorkout = afterWorkout.sections.find(section => section.id === probe.id)?.workouts.find(row => row.titleEn === 'Muscle shot chest');
    if (!probeWorkout) throw new Error('probe workout missing');
    probeWorkoutId = probeWorkout.id;
    notes.probe = { sectionId: probe.id, workoutId: probeWorkout.id, muscles: probeWorkout.muscles };
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Thêm Component' }).click();
    await page.locator(`.hc-wk[data-workout="${probeWorkout.id}"]`).waitFor();
    notes.probeCardText = ((await page.locator(`.hc-wk[data-workout="${probeWorkout.id}"]`).innerText()) || '').replace(/\s+/g, ' ').trim();
    await page.locator(`.hc-wk[data-workout="${probeWorkout.id}"]`).screenshot({ path: path.join(out, 'cms-probe-card-1366x768.png') });
    save('cms-probe-card-1366x768.png');
    await cms.close();

    const app = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const phone = await app.newPage();
    phone.setDefaultTimeout(45000);
    const login = await app.request.post(origin + '/api/auth/sign-in/demo-phone', {
      data: { phone: '0123456789' },
      headers: { origin, 'content-type': 'application/json' },
    });
    if (!login.ok()) throw new Error(`demo login ${login.status()}`);
    await phone.addInitScript(() => {
      localStorage.setItem('mingalar-locale', 'en');
      localStorage.setItem('mingalar-theme', 'dark');
    });
    await phone.goto(origin, { waitUntil: 'domcontentloaded' });
    if (await phone.locator('.ob3').count()) throw new Error('onboarding still open');
    await phone.locator('.mf-wk-list .mf-wk').first().waitFor();
    const sections = await (await app.request.get(origin + '/api/training/sections?place=home')).json();
    const rows = Array.isArray(sections) ? sections : [];
    const stretch = rows.find(row => row.focus === 'stretch');
    notes.stretchSection = stretch ? { id: stretch.id, workouts: (stretch.workouts || []).map(row => ({ id: row.id, minutes: row.minutes, focus: row.focus })) } : null;
    const ten = (stretch?.workouts || []).find(row => row.minutes === 10);
    const fifteen = (stretch?.workouts || []).find(row => row.minutes === 15);
    const fortyFive = (stretch?.workouts || []).find(row => row.minutes === 45);
    if (stretch) {
      await phone.locator('.mf-wk-list .mf-wk').filter({ hasText: /Stretch/i }).first().click();
      await phone.locator('.mf-qc-list .mf-qc').first().waitFor();
      await phone.screenshot({ path: path.join(out, 'app-stretch-list-390x844.png') });
      save('app-stretch-list-390x844.png');
      async function openDuration(minutes, key) {
        const card = phone.locator('.mf-qc-list .mf-qc').filter({ hasText: new RegExp(String(minutes)) }).first();
        await card.click();
        const list = phone.locator('.mf-qw-list li').first();
        const alert = phone.locator('.explain-box');
        await Promise.race([list.waitFor({ timeout: 20000 }), alert.waitFor({ timeout: 20000 })]).catch(() => {});
        notes[key] = {
          rows: await phone.locator('.mf-qw-list li').count(),
          more: await phone.locator('.mf-qw-more').count(),
          chips: ((await phone.locator('.mf-qw-chips').innerText().catch(() => '')) || '').replace(/\s+/g, ' ').trim(),
          error: await alert.count(),
        };
        await phone.screenshot({ path: path.join(out, `app-stretch-${minutes}-390x844.png`) });
        save(`app-stretch-${minutes}-390x844.png`);
        await phone.locator('.mf-qw-back').click();
        await phone.locator('.mf-qc-list .mf-qc').first().waitFor();
      }
      if (ten) await openDuration(10, 'stretch10');
      if (fifteen) await openDuration(15, 'stretch15');
      notes.stretch45present = !!fortyFive;
    }
    const probeCard = rows.find(row => row.id === probeSectionId);
    notes.appProbeFocus = probeCard?.workouts?.find(row => row.id === probeWorkoutId)?.focus;
    await app.close();

    const pass = notes.previewBlocks === 0 && notes.videoButtons === 0
      && /\d+\s+bài tập/.test(notes.autoCardText) && /\d+\s+bài tập/.test(notes.curatedCardText)
      && notes.fullTicks === 7
      && notes.parentTicks > 1 && notes.parentTicks <= 3
      && notes.hintInBox === false && /Không chọn/.test(notes.hintBelow || '')
      && notes.singleTicks === 0
      && notes.filterOptions?.[0] === 'Tất cả nhóm'
      && !(notes.filterOptions || []).includes('Chưa chọn nhóm cơ')
      && !(notes.filterOptions || []).includes('Tất cả nhóm cơ')
      && notes.stretch10?.rows === 3 && notes.stretch10?.more === 0
      && (!notes.stretch15 || (notes.stretch15.rows === 4 && notes.stretch15.more === 0))
      && notes.appProbeFocus === 'chest';
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ status: pass ? 'PASS' : 'FAIL', notes }, null, 2));
    console.log(JSON.stringify({ status: pass ? 'PASS' : 'FAIL', notes }));
    if (!pass) process.exitCode = 1;
  } finally {
    try {
      const cms = await browser.newContext();
      await cms.request.post(origin + '/api/admin/login', {
        data: { username: creds.username, password: creds.password },
        headers: { origin, 'content-type': 'application/json' },
      });
      if (probeWorkoutId) await cms.request.post(origin + '/api/admin/workouts/delete', { data: { id: probeWorkoutId }, headers: { origin, 'content-type': 'application/json' } });
      if (probeSectionId) await cms.request.post(origin + '/api/admin/sections/delete', { data: { id: probeSectionId }, headers: { origin, 'content-type': 'application/json' } });
      await cms.close();
    } catch { /* cleanup best-effort */ }
    await browser.close();
  }
})().catch(error => {
  console.error(JSON.stringify({ status: 'FAIL', error: error.message, secretsPrinted: false }));
  process.exitCode = 1;
});
