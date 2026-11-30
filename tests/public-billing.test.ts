import { expect, test } from 'vitest';
import { publicBilling, billingAdmin, saveBillingPackage } from '../src/server/billing';
import { billingPackageInput } from '../src/shared/billing-package-input';
import { prisma } from '../src/shared/lib/prisma';

test('public prices follow CMS saves, hide inactive packages and never expose account data', async () => {
  const id = `public-price-${Date.now()}`;
  await prisma.billingPackage.create({ data: { id, code: id.replaceAll('-', '_').toUpperCase(), kind: 'topup', tier: 'premium', nameEn: 'Public test', nameMy: 'Public test', price: 349, currency: 'Ks', credits: 200, durationDays: 0, planMoves: 0, features: [], active: true, autoRenew: false, recommended: false, sortOrder: 990 } });
  try {
    const before = await publicBilling();
    expect(Object.keys(before).sort()).toEqual(['costs','demoPurchase','freeMode','gated','packages','prize'].sort());
    expect(before.packages.find(p => p.id === id)?.price).toBe(349);
    const row = (await billingAdmin()).packages.find(p => p.id === id)!;
    await saveBillingPackage(billingPackageInput({ ...row, price: 399 }));
    expect((await publicBilling()).packages.find(p => p.id === id)?.price).toBe(399);
    await saveBillingPackage(billingPackageInput({ ...row, active: false }));
    expect((await publicBilling()).packages.some(p => p.id === id)).toBe(false);
  } finally { await prisma.billingPackage.delete({ where: { id } }); }
});
