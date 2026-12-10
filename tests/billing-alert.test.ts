import { afterAll, expect, test } from 'vitest';
import { prisma } from '../src/shared/lib/prisma';
import { activatePackage, billingFor } from '../src/server/billing';
import { billingAlert, daysLeft, type BillingView } from '../src/shared/billing';

const prefix = `alert-${Date.now()}`;
afterAll(async () => { await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } }); });

const DAY = 86400000, now = Date.parse('2026-11-30T05:00:00Z');
const pkgs = [{ id: 'd', durationDays: 1 }, { id: 'm', durationDays: 30 }] as BillingView['packages'];
const view = (over: Partial<BillingView>) => ({ packages: pkgs, packageId: null, packageUntil: null, lastPackage: null, credits: { free: 20, freeDaily: 20, package: 0, topup: 0, total: 20 }, ...over }) as BillingView;

test('coach alert order: package just ended, then no credits, then a multi-day package ending within a day', () => {
  expect(billingAlert(view({}), now)).toBe(null);
  expect(billingAlert(view({ lastPackage: { id: 'm', until: new Date(now - DAY).toISOString() }, credits: { free: 0, freeDaily: 20, package: 0, topup: 0, total: 0 } }), now)).toMatchObject({ kind: 'expired', packageId: 'm' });
  expect(billingAlert(view({ credits: { free: 0, freeDaily: 20, package: 0, topup: 0, total: 0 } }), now)).toEqual({ kind: 'noCredits' });
  expect(billingAlert(view({ packageId: 'm', packageUntil: new Date(now + DAY / 2).toISOString() }), now)).toMatchObject({ kind: 'ending', packageId: 'm' });
  expect(billingAlert(view({ packageId: 'm', packageUntil: new Date(now + 3 * DAY).toISOString() }), now)).toBe(null);
  expect(billingAlert(view({ packageId: 'd', packageUntil: new Date(now + DAY / 2).toISOString() }), now)).toBe(null); // Daily always ends within a day: no nagging
  expect(daysLeft(new Date(now + 27.2 * DAY).toISOString(), now)).toBe(28);
});

test('an ended package is reported for 3 days as lastPackage, then dropped', async () => {
  const id = `${prefix}-u`; await prisma.user.create({ data: { id, name: 'U', email: `${id}@example.test` } });
  await activatePackage(id, 'pkg-week', `${prefix}-w`);
  expect(await billingFor(id)).toMatchObject({ packageId: 'pkg-week', lastPackage: null });
  await prisma.creditWallet.update({ where: { userId: id }, data: { packageUntil: new Date(Date.now() - DAY) } });
  expect(await billingFor(id)).toMatchObject({ packageId: null, lastPackage: { id: 'pkg-week' }, credits: { package: 0 } });
  await prisma.creditWallet.update({ where: { userId: id }, data: { packageUntil: new Date(Date.now() - 4 * DAY) } });
  expect((await billingFor(id)).lastPackage).toBe(null);
});
