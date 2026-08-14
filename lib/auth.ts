import { betterAuth } from 'better-auth';
import { prismaAdapter } from '@better-auth/prisma-adapter';
import { prisma } from '@/lib/prisma';
import { nextCookies } from 'better-auth/next-js';
import { sendMail } from '@/lib/mailer';
import { renderResetPasswordEmail } from '@/lib/templates/reset-password-email';
import { renderVerificationEmail } from '@/lib/templates/verification-email';

const RESET_PASSWORD_EXPIRES_IN_SECONDS = 60 * 60; // 1 hour

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'mysql',
  }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    requireEmailVerification: true,
    resetPasswordTokenExpiresIn: RESET_PASSWORD_EXPIRES_IN_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: 'Reset your password',
        html: renderResetPasswordEmail({
          url,
          name: user.name,
          expiresInMinutes: RESET_PASSWORD_EXPIRES_IN_SECONDS / 60,
        }),
      });
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: 'Verify your email',
        html: renderVerificationEmail({ url, name: user.name }),
      });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  plugins: [nextCookies()],
});