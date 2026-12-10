// Better Auth/Prisma integration adapted from Workout.cool (MIT; licenses/).
// Use Better Auth's password hashing and exact origins instead of upstream's custom hash/wildcard.
import { betterAuth } from 'better-auth';
import { anonymous } from 'better-auth/plugins';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { headers } from 'next/headers';
import { prisma } from '@/shared/lib/prisma';
import { ApiError } from './validation';
import { appOrigins } from './origins';
import { isMember } from '@/shared/member-access';
import { demoPhonePlugin } from './demo-phone-plugin';
import { demoPhoneEnabled, isDemoPhoneEmail } from './demo-phone';

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'sqlite' }),
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: appOrigins(),
  emailAndPassword: { enabled: false, minPasswordLength: 10, maxPasswordLength: 128 },
  socialProviders: {},
  plugins: [anonymous({ generateName: () => "Guest", disableDeleteAnonymousUser: true }), demoPhonePlugin()],
  account: { accountLinking: { enabled: true, allowDifferentEmails: false } },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24, cookieCache: { enabled: false } },
  rateLimit: { enabled: true, window: 60, max: 30, customRules: { '/sign-in/demo-phone': { window: 60, max: 20 } } },
});

export async function requiredUser(request?: Request) {
  const session = await auth.api.getSession({ headers: request?.headers ?? await headers() });
  if (!session?.user || !isMember(session.user)) throw new ApiError(401, 'UNAUTHORIZED');
  if (isDemoPhoneEmail(session.user.email) && !demoPhoneEnabled()) throw new ApiError(401, 'UNAUTHORIZED');
  return session.user;
}
/** Signed-in member, or null for a guest. Never a caller-supplied user id. */
export async function optionalMember(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user || !isMember(session.user)) return null;
    if (isDemoPhoneEmail(session.user.email) && !demoPhoneEnabled()) return null;
    return session.user;
  } catch { return null; }
}
