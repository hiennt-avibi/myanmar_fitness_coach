const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { PrismaClient } = require('@prisma/client');
const { chromium } = require('C:/Users/DELL 5470/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const origin = 'http://localhost:3000';
const out = path.resolve('output/playwright/cms-card-exercises');
const store = 'C:/Users/DELL 5470/AppData/Local/Cursor/AgentStores/cursor_agent_stores/bc-fcbe273c-7524-4be8-8a07-e1290ef358b8/files/media/cms-card-exercises';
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

const dbUrl = 'file:D:/myanmar_fitness_coach/output/feedback-dec7.db';
const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });

async function confirmExtraVideos() {
  const ready = await prisma.catalogVideo.findMany({
    where: { status: 'published', rightsConfirmed: true },
    select: { exerciseId: true },
  });
  const used = new Set(ready.map(row => row.exerciseId));
  const extras = await prisma.catalogVideo.findMany({
    where: { status: 'published', rightsConfirmed: false },
    include: { exercise: { select: { id: true, equipment: true, tags: true } } },
    orderBy: { id: 'asc' },
  });
  const ids = [];
  for (const row of extras) {
    if (used.has(row.exerciseId)) continue;
    const equipment = Array.isArray(row.exercise.equipment) ? row.exercise.equipment : [];
    const tags = Array.isArray(row.exercise.tags) ? row.exercise.tags : [];
    if (!equipment.length || equipment.some(item => item !== 'body weight')) continue;
    if (tags.some(tag => tag === 'warmup' || tag === 'cooldown')) continue;
    used.add(row.exerciseId);
    ids.push(row.id);
    if (used.size >= 8) break;
  }
  if (used.size < 6) throw new Error('not enough unique home catalog videos to confirm');
  if (ids.length) await prisma.catalogVideo.updateMany({ where: { id: { in: ids } }, data: { rightsConfirmed: true } });
  return ids;
}

async function revertVideos(ids) {
  if (!ids.length) return;
  await prisma.catalogVideo.updateMany({ where: { id: { in: ids } }, data: { rightsConfirmed: false } });
}

(async () => {
  const creds = adminCreds();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const notes = { secretsPrinted: false };
  let extraIds = [];
  try {
    extraIds = await confirmExtraVideos();
    notes.tempConfirmed = extraIds.length;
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

    const sections = await (await cms.request.get(origin + '/api/admin/sections?place=home')).json();
    const workouts = sections.sections.flatMap(section => section.workouts.map(workout => ({ ...workout, sectionId: section.id, focus: section.focus })));
    const auto = workouts.find(workout => workout.mode === 'auto' && (workout.focus === 'all' || workout.focus === 'chest'))
      || workouts.find(workout => workout.mode === 'auto' && workout.status === 'published')
      || workouts.find(workout => workout.mode === 'auto');
    const curated = workouts.find(workout => workout.mode === 'curated' && workout.items.length > 0) || workouts.find(workout => workout.mode === 'curated');
    if (!auto || !curated) throw new Error('need both auto and curated workouts');
    notes.auto = { id: auto.id, minutes: auto.minutes, items: auto.items.length, focus: auto.focus };
    notes.curated = { id: curated.id, minutes: curated.minutes, items: curated.items.length };

    const autoCard = page.locator(`.hc-wk[data-workout="${auto.id}"]`);
    const curatedCard = page.locator(`.hc-wk[data-workout="${curated.id}"]`);
    await autoCard.scrollIntoViewIfNeeded();
    notes.autoCardText = ((await autoCard.innerText()) || '').replace(/\s+/g, ' ').trim();
    notes.autoHasVideoButton = /\bVideo\s*\(/.test(notes.autoCardText);
    notes.curatedCardText = ((await curatedCard.innerText()) || '').replace(/\s+/g, ' ').trim();
    notes.curatedHasVideoButton = /\bVideo\s*\(/.test(notes.curatedCardText);
    notes.videoButtons = await page.getByRole('button', { name: /Video\s*\(/ }).count();
    await autoCard.screenshot({ path: path.join(out, 'cms-auto-card-1366x768.png') });
    save('cms-auto-card-1366x768.png');
    await curatedCard.scrollIntoViewIfNeeded();
    await curatedCard.screenshot({ path: path.join(out, 'cms-curated-card-1366x768.png') });
    save('cms-curated-card-1366x768.png');
    await page.screenshot({ path: path.join(out, 'cms-components-cards-1366x768.png') });
    save('cms-components-cards-1366x768.png');

    await autoCard.getByRole('button', { name: 'Sửa' }).click();
    await page.locator('dialog[open] .hc-workout-form').waitFor();
    const typeSelect = page.locator('.hc-workout-form label').filter({ hasText: 'Kiểu' }).locator('select');
    const minutesSelect = page.locator('.hc-workout-form label').filter({ hasText: 'Phút' }).locator('select');
    await typeSelect.selectOption('auto');
    await minutesSelect.selectOption('10');
    await page.locator('[data-auto-preview] .hc-pick-row').first().waitFor();
    await page.waitForFunction(() => document.querySelectorAll('[data-auto-preview] .hc-pick-row').length >= 3);
    await page.locator('.hc-auto-preview').scrollIntoViewIfNeeded();
    notes.autoTenRows = await page.locator('[data-auto-preview] .hc-pick-row').count();
    notes.autoPreviewTitle = ((await page.locator('.hc-auto-preview h3').innerText()) || '').trim();
    await page.locator('.hc-auto-preview').screenshot({ path: path.join(out, 'cms-auto-preview-10-1366x768.png') });
    save('cms-auto-preview-10-1366x768.png');

    await minutesSelect.selectOption('45');
    await page.waitForFunction(() => document.querySelectorAll('[data-auto-preview] .hc-pick-row').length >= 6);
    await page.locator('.hc-auto-preview').scrollIntoViewIfNeeded();
    notes.autoFortyFiveRows = await page.locator('[data-auto-preview] .hc-pick-row').count();
    await page.locator('.hc-auto-preview').screenshot({ path: path.join(out, 'cms-auto-preview-45-1366x768.png') });
    save('cms-auto-preview-45-1366x768.png');

    await page.locator('dialog[open] .icon-button').click();
    await page.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});

    await curatedCard.scrollIntoViewIfNeeded();
    await curatedCard.getByRole('button', { name: 'Sửa' }).click();
    await page.locator('dialog[open] .hc-workout-form').waitFor();
    await page.locator('.hc-picker').waitFor();
    const addButtons = page.locator('.hc-picker-col').first().locator('.hc-pick-row button.ds-icon-action');
    notes.curatedLibrary = await addButtons.count();
    const before = await page.locator('.hc-picker section').nth(1).locator('.hc-pick-row').count();
    for (let i = 0; i < await addButtons.count(); i += 1) {
      const btn = addButtons.nth(i);
      if (!(await btn.isDisabled())) { await btn.scrollIntoViewIfNeeded(); await btn.click(); break; }
    }
    const afterAdd = await page.locator('.hc-picker section').nth(1).locator('.hc-pick-row').count();
    const remove = page.locator('.hc-picker section').nth(1).locator('.hc-pick-row button[aria-label="Bỏ video"]').last();
    if (await remove.count()) await remove.click();
    const afterRemove = await page.locator('.hc-picker section').nth(1).locator('.hc-pick-row').count();
    notes.curatedPick = { before, afterAdd, afterRemove };
    await page.screenshot({ path: path.join(out, 'cms-curated-picker-1366x768.png') });
    save('cms-curated-picker-1366x768.png');
    await page.locator('dialog[open] .icon-button').click();

    const pass = !notes.autoHasVideoButton && !notes.curatedHasVideoButton && notes.videoButtons === 0
      && notes.autoTenRows === 3 && notes.autoFortyFiveRows === 6
      && notes.curatedPick.afterAdd >= notes.curatedPick.before
      && /\d+\s+bài tập/.test(notes.autoCardText) && /\d+\s+bài tập/.test(notes.curatedCardText);
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ status: pass ? 'PASS' : 'FAIL', notes }, null, 2));
    console.log(JSON.stringify({ status: pass ? 'PASS' : 'FAIL', notes }));
    if (!pass) process.exitCode = 1;
    await cms.close();
  } finally {
    await revertVideos(extraIds).catch(() => {});
    await prisma.$disconnect().catch(() => {});
    await browser.close();
  }
})().catch(error => {
  console.error(JSON.stringify({ status: 'FAIL', error: error.message, secretsPrinted: false }));
  process.exitCode = 1;
});
