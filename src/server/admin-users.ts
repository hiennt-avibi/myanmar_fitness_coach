import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';

// CMS-only user management. Callers must pass requireCms + requireSameOrigin first.
export async function listUsers(query: string | null) {
  const q = (query ?? '').trim().slice(0, 100);
  const rows = await prisma.user.findMany({
    where: q ? { OR: [{ email: { contains: q } }, { name: { contains: q } }] } : undefined,
    orderBy: { createdAt: 'desc' }, take: 50,
    select: { id: true, email: true, name: true, createdAt: true, updatedAt: true, _count: { select: { workouts: true } } },
  });
  return { users: rows.map(u => ({ id: u.id, email: u.email, name: u.name, createdAt: u.createdAt, updatedAt: u.updatedAt, workouts: u._count.workouts })) };
}

// confirm:true is sent only by the confirmation dialog's delete button (owner decision: no retyping the email)
const deleteSchema = z.object({ userId: z.string().min(1).max(100), confirm: z.literal(true) }).strict();
/** Permanently deletes the account and every owned row (all relations cascade from User). */
export async function deleteUser(raw: unknown) {
  const { userId } = deleteSchema.parse(raw);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) throw new ApiError(404, 'NOT_FOUND');
  await prisma.$transaction([
    prisma.adminGrant.deleteMany({ where: { email: user.email.toLowerCase() } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);
  return { ok: true };
}
