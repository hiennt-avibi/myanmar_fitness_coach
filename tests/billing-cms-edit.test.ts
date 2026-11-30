import { expect, test } from 'vitest';
import { billingAdmin, saveBillingPackage } from '../src/server/billing';
import { billingPackageInput } from '../src/shared/billing-package-input';
import { prisma } from '../src/shared/lib/prisma';

test('CMS read model edits save through the strict mutation contract and survive reload', async () => {
  const id = `cms-edit-${Date.now()}`;
  await prisma.billingPackage.create({ data: { id, code: id.replaceAll('-', '_').toUpperCase(), kind: 'topup', tier: 'premium', nameEn: 'Edit regression', nameMy: 'Edit regression', price: 349, currency: 'Ks', durationDays: 0, credits: 200, planMoves: 0, features: [], autoRenew: false, recommended: false, active: false, sortOrder: 990 } });
  try {
    const row = (await billingAdmin()).packages.find(p => p.id === id)!;
    expect(row).toHaveProperty('inherited');
    await expect(saveBillingPackage({ ...row, price: 399 })).rejects.toMatchObject({ name: 'ZodError' });
    const input = billingPackageInput({ ...row, price: 399, credits: 250 });
    expect(input).not.toHaveProperty('inherited');
    expect(input).not.toHaveProperty('tier');
    expect(input).not.toHaveProperty('createdAt');
    await saveBillingPackage(input);
    const reloaded = (await billingAdmin()).packages.find(p => p.id === id)!;
    expect(reloaded.price).toBe(399);
    expect(reloaded.credits).toBe(250);
  } finally { await prisma.billingPackage.delete({ where: { id } }); }
});
