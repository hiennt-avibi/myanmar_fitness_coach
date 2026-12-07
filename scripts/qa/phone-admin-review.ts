import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../src/shared/lib/prisma';
import { demoPhoneEmail } from '../../src/server/demo-phone';
import { saveIntake } from '../../src/server/intake';
import { DEFAULT_BODY_PREFERENCES } from '../../src/shared/body-preferences';

// Fixed localhost + explicitly isolated SQLite fixture, never a production account/database.
if (!process.env.DATABASE_URL?.endsWith('/output/admin-phone-test.db')) throw new Error('Isolated admin test SQLite required');
const loadModule = createRequire(import.meta.url);
const { chromium } = loadModule('C:/Users/admin/AppData/Local/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright');
const base = 'http://localhost:3105', out = 'output/playwright/phone-admin', ids: string[] = [];
async function main() {
  mkdirSync(out, { recursive: true });
  const phones = ['0989403965', '0963948901'];
  for (const phone of phones) {
    if (await prisma.user.findUnique({ where: { email: demoPhoneEmail(phone) } })) throw new Error('Fixture already exists; refusing to replace it');
    const id = 'admin-browser-' + randomUUID(); ids.push(id);
    await prisma.user.create({ data: { id, name: `Demo ${phone}`, email: demoPhoneEmail(phone) } });
    await saveIntake(id, { locale: 'en', goal: 'general_fitness', experience: 'beginner', equipment: ['body weight'], daysPerWeek: 3, limitations: '', weightUnit: 'kg', distanceUnit: 'km', timezone: 'Asia/Yangon', heightCm: 170, weightKg: 70, age: 30, sex: 'unspecified', activityLevel: 'active', trainingLocation: 'home', sessionMinutes: 20, weightGoal: 'maintain', bodyPreferences: DEFAULT_BODY_PREFERENCES, screening: { heart: false, chestPain: false, dizziness: false, joint: false, medication: false, pregnancy: false, other: false }, healthClearance: false });
  }
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const reports = [];
    for (const [index, phone] of phones.entries()) {
      const viewport = index === 0 ? { width: 390, height: 844 } : { width: 1440, height: 1000 };
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      const page = await context.newPage(), errors: string[] = [];
      page.on('pageerror', (error: Error) => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('mingalar-locale', 'en'));
      await page.goto(base + '/?view=profile');
      await page.locator('input[type=tel]').fill(phone);
      const challengeReply = page.waitForResponse((r: { url(): string }) => r.url().endsWith('/api/auth/sign-in/demo-phone'));
      await page.locator('.phone-login-form button[type=submit]').click();
      const challenge = await challengeReply;
      assert.equal(challenge.status(), 200, await challenge.text());
      await page.locator('input[autocomplete=one-time-code]').fill('332004');
      const signInReply = page.waitForResponse((r: { url(): string }) => r.url().endsWith('/api/auth/sign-in/demo-phone'));
      await page.locator('.phone-login-form button[type=submit]').click();
      const signedIn = await signInReply;
      assert.equal(signedIn.status(), 200, await signedIn.text());
      await page.locator('.phone-login-form').waitFor({ state: 'hidden' });
      const response = await context.request.get(base + '/api/fitness/bootstrap');
      assert.equal(response.status(), 200);
      // The UI page checks below cover the visible privileged state; wallet verified directly in the fixture DB.
      assert.equal((await prisma.creditWallet.findUniqueOrThrow({ where: { userId: ids[index] } })).topupCredits, 10000);
      await page.goto(base + '/?view=myplan');
      await page.locator('.mf-ps').waitFor();
      await page.screenshot({ path: `${out}/${index}-plan.png`, fullPage: true });
      await page.goto(base + '/?view=achievements');
      await page.getByText('Admin preview', { exact: true }).first().waitFor();
      assert.equal(await page.locator('.achievement-badge.locked').count(), 0);
      assert.equal(await page.getByText('Admin preview', { exact: true }).count(), 7);
      await page.screenshot({ path: `${out}/${index}-achievements.png`, fullPage: true });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
      reports.push({ viewport, phoneIndex: index, adminBadges: 7, walletGrant: 10000, pageErrors: errors, overflow: false });
      await context.close();
    }
    writeFileSync(out + '/results.json', JSON.stringify({ status: 'PASS', reports, sms: false, providerCalls: false, payments: false }, null, 2));
    console.log('PASS phone admin browser: both OTP identities, trial wallet, seven badge previews, mobile/desktop');
  } finally { await browser.close(); }
}
main().finally(async () => { await prisma.user.deleteMany({ where: { id: { in: ids } } }); await prisma.$disconnect(); }).catch(error => { console.error(error.message); process.exitCode = 1; });
