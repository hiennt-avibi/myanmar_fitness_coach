import { prisma } from '@/shared/lib/prisma';
import { isPhoneAdmin } from './demo-phone';

/** One owner-authorized grant, not a recurring refill. AI still spends real wallet credits. */
export async function provisionPhoneAdminTrial(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!isPhoneAdmin(user?.email)) return false;
  const ref = `owner-phone-admin-v1:${userId}`;
  return prisma.$transaction(async tx => {
    if (await tx.creditLedger.findUnique({ where: { ref } })) return false;
    await tx.creditWallet.upsert({ where: { userId }, create: { userId, topupCredits: 10000 }, update: { topupCredits: { increment: 10000 } } });
    await tx.creditLedger.create({ data: { userId, ref, delta: 10000, action: 'admin_trial', note: 'Owner-authorized test credits; one grant per phone account, normal AI spending' } });
    return true;
  });
}
