// Full regression, part 4 (disposable preview started with throwaway ADMIN_USERNAME=qa-cms / ADMIN_PASSWORD=qa-cms-pass-2026):
// gym single-arm move mirrored halfway through the rep set, then the /admin CMS: login, wrong password, user search,
// admin grant/revoke, permanent account delete with typed-email confirmation.
async page => {
  const origin = new URL(page.url()).origin; if (!new URL(origin).hostname.endsWith('.w.modal.host')) throw new Error('Disposable preview only');
  const OUT = 'D:/workout_fitness/output/playwright/regression/'; const R = []; const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const check = async (id, name, fn) => { try { const d = await fn(); R.push({ id, name, status: 'PASS', detail: d ?? '' }); } catch (e) { R.push({ id, name, status: 'FAIL', detail: String(e.message ?? e).slice(0, 300) }); await page.screenshot({ path: OUT + id + '-fail.png' }).catch(() => {}); } };
  const must = (c, m) => { if (!c) throw new Error(m); };
  const api = (path, data) => page.evaluate(async ([p, d]) => { const r = await fetch(p, d ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) } : {}); return { status: r.status, body: await r.json().catch(() => null) }; }, [path, data]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.post(origin + '/api/auth/sign-out', { headers: { Origin: origin }, data: {} });
  await page.goto(origin + '/'); await page.evaluate(() => { localStorage.setItem('mingalar-locale', 'en'); localStorage.setItem('mingalar-music', 'none'); });
  const email = `gym-${Date.now()}@example.test`;
  await check('G01', 'gym account: single-arm triceps kickback shows Left, then mirrored Right halfway (voice "Switch sides")', async () => {
    must((await api('/api/auth/sign-up/email', { name: 'Gym QA', email, password: 'Disposable-gym-2026' })).status === 200, 'signup');
    const intake = await api('/api/training/intake', { locale: 'en', goal: 'build_strength', experience: 'intermediate', equipment: ['dumbbell', 'bench', 'cable', 'machine', 'barbell'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 175, weightKg: 75, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'gym', sessionMinutes: 45, weightGoal: 'maintain', bodyPreferences: { focusAreas: ['full'], waistGoal: 'maintain', gluteGoal: 'maintain', currentWaist: 'unsure', currentGlutes: 'unsure', protectedAreas: [] }, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false });
    must(intake.status === 200, 'intake ' + intake.status);
    for (let i = 0; i < 40; i++) { const j = (await api('/api/training/plan/ai-job')).body; if (j?.status !== 'running') break; await page.waitForTimeout(1000); }
    await api('/api/training/plan/ai-job/seen', {});
    const s = await api('/api/training/free', { name: 'Arms', location: 'gym', exercises: [{ exerciseId: 'gym-triceps-kickback', sets: 1, reps: 6, restSeconds: 30, targetKg: 5, timed: false }, { exerciseId: 'gym-cable-biceps-curl', sets: 1, reps: 6, restSeconds: 30, targetKg: 10, timed: false }] });
    must(s.status === 200, 'free ' + s.status + JSON.stringify(s.body));
    await page.reload(); await page.locator('.mobile-nav').waitFor({ timeout: 20000 });
    await page.locator('.mobile-nav button').nth(1).click(); await page.waitForTimeout(1200);
    await page.locator('[data-exercise]').first().click(); await page.waitForTimeout(1500); await page.locator('.start-bar-go').click();
    await page.locator('.minimal-player').waitFor({ timeout: 20000 });
    const st = () => page.evaluate(() => ({ phase: (document.querySelector('.minimal-player')?.className.match(/phase-(\w+)/) ?? [])[1], label: document.querySelector('.player-state')?.textContent ?? '', mirrored: !!document.querySelector('.player-media video[data-side="2"]') && document.querySelector('.player-media video').currentSrc.includes('/mirror/') }));
    let a; for (let i = 0; i < 40; i++) { a = await st(); if (a.phase === 'work') break; await page.waitForTimeout(500); }
    must(/left/i.test(a.label) && !a.mirrored, 'start ' + JSON.stringify(a)); await page.screenshot({ path: OUT + 'G01-left.png' });
    let b; for (let i = 0; i < 40; i++) { b = await st(); if (b.mirrored) break; await page.waitForTimeout(1000); }
    must(/right/i.test(b.label) && b.mirrored, 'half ' + JSON.stringify(b)); await page.screenshot({ path: OUT + 'G01-right.png' });
    const id = (await api('/api/fitness/bootstrap')).body.activeSession.id; let end;
    for (let k = 0; k < 4; k++) { const rev = (await api('/api/training/sessions/' + id)).body?.revision ?? 0; end = await api('/api/training/sessions/' + id + '/action', { actionId: 'qa-end-' + Date.now() + k, revision: rev, kind: 'abandon', confirm: true }); if (end.status === 200) break; await page.waitForTimeout(800); }
    must(end.status === 200, 'abandon ' + end.status + ' ' + JSON.stringify(end.body));
    return '6 reps x 2 sides = 36 s; mirrored at 18 s';
  });
  await page.request.post(origin + '/api/auth/sign-out', { headers: { Origin: origin }, data: {} });
  await check('C01', 'CMS: wrong password refused, correct login opens the dashboard', async () => {
    await page.setViewportSize({ width: 1440, height: 900 }); await page.goto(origin + '/admin');
    await page.getByLabel('Tên đăng nhập').fill('qa-cms'); await page.getByLabel('Mật khẩu').fill('wrong-password'); await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await page.locator('.error-text').waitFor({ timeout: 10000 });
    await page.getByLabel('Mật khẩu').fill('qa-cms-pass-2026'); await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await page.getByText('Tài khoản người dùng').waitFor({ timeout: 15000 }); await page.screenshot({ path: OUT + 'C01-cms.png', fullPage: true });
  });
  await check('C02', 'CMS: grant then revoke admin for the gym account email', async () => {
    await page.getByPlaceholder('Email tài khoản').fill(email); await page.getByRole('button', { name: 'Cấp quyền' }).click();
    await page.locator('section', { hasText: 'Tài khoản admin' }).locator('.admin-grant-list li', { hasText: email }).waitFor({ timeout: 10000 });
    await page.locator('section', { hasText: 'Tài khoản admin' }).locator('.admin-grant-list li', { hasText: email }).getByRole('button', { name: 'Thu hồi' }).click();
    await page.waitForTimeout(1500); must(!(await page.locator('section', { hasText: 'Tài khoản admin' }).locator('.admin-grant-list li', { hasText: email }).count()), 'still granted');
  });
  await check('C03', 'CMS: search the user, delete needs the exact email, account and data are gone', async () => {
    await page.getByLabel('Tìm theo email hoặc tên').fill(email); await page.waitForTimeout(1200);
    const row = page.locator('section', { hasText: 'Tài khoản người dùng' }).locator('li', { hasText: email }); must(await row.count() === 1, 'not found');
    await row.getByRole('button', { name: 'Xoá' }).click(); const dlg = page.getByRole('dialog'); const go = dlg.getByRole('button', { name: 'Xoá vĩnh viễn' });
    await dlg.locator('input').fill('someone-else@example.test'); must(await go.isDisabled(), 'enabled with wrong email');
    await dlg.locator('input').fill(email); await go.click(); await page.waitForTimeout(1500);
    must(!(await row.count()), 'still listed'); await page.goto(origin + '/');
    const login = await page.request.post(origin + '/api/auth/sign-in/email', { headers: { Origin: origin }, data: { email, password: 'Disposable-gym-2026' } });
    must(!login.ok(), 'deleted account can still sign in ' + login.status()); return 'sign-in after delete: ' + login.status();
  });
  R.push({ id: 'G00', name: 'page errors during part 4', status: errors.length ? 'FAIL' : 'PASS', detail: [...new Set(errors)].join(' | ').slice(0, 300) });
  return { email, results: R };
}
