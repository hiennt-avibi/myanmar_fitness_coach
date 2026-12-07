import { createAuthEndpoint, APIError, formCsrfMiddleware } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { provisionPhoneAdminTrial } from './phone-admin-trial';
import { demoPhoneBody, demoPhoneEmail, demoPhoneEnabled, demoPhoneNeedsOtp, normalizeDemoPhone } from './demo-phone';

export function demoPhonePlugin() {
  return {
    id: 'demo-phone',
    endpoints: {
      demoPhoneSignIn: createAuthEndpoint('/sign-in/demo-phone', { method: 'POST', body: demoPhoneBody, use: [formCsrfMiddleware] }, async ctx => {
        const origin = ctx.request?.headers.get('origin');
        if (origin && !ctx.context.isTrustedOrigin(origin, { allowRelativePaths: false })) throw new APIError('FORBIDDEN', { message: 'Invalid origin' });
        if (!demoPhoneEnabled()) throw new APIError('FORBIDDEN', { code: 'DEMO_LOGIN_DISABLED', message: 'Demo login is unavailable' });
        const phone = normalizeDemoPhone(ctx.body.phone);
        if (!phone) throw new APIError('BAD_REQUEST', { code: 'INVALID_PHONE', message: 'Enter a valid phone number' });
        if (demoPhoneNeedsOtp(phone)) {
          if (!ctx.body.otp) return ctx.json({ requiresOtp: true });
          if (ctx.body.otp !== '332004') throw new APIError('UNAUTHORIZED', { code: 'INVALID_OTP', message: 'Incorrect demo OTP' });
        }
        const email = demoPhoneEmail(phone);
        let user = (await ctx.context.internalAdapter.findUserByEmail(email))?.user;
        if (!user) {
          try {
            user = await ctx.context.internalAdapter.createUser({ email, emailVerified: false, name: `Demo ${phone}`, isAnonymous: false }, { method: 'demo-phone' });
          } catch (error) {
            // Concurrent first visits may race the unique email; reuse only this demo identity.
            user = (await ctx.context.internalAdapter.findUserByEmail(email))?.user;
            if (!user) throw error;
          }
        }
        await provisionPhoneAdminTrial(user.id);
        const session = await ctx.context.internalAdapter.createSession(user.id);
        if (!session) throw new APIError('INTERNAL_SERVER_ERROR', { message: 'Could not create session' });
        await setSessionCookie(ctx, { user, session });
        return ctx.json({ success: true });
      }),
    },
  };
}
