# Password reset

# 1. Request reset
User submits email at /auth/forgot-password → `auth.api.requestPasswordReset` triggers `sendResetPassword` callback → Nodemailer sends via Gmail SMTP.

# 2. Reset
User clicks email link → /auth/reset-password?token=... → submits new password → `auth.api.resetPassword` validates token + writes scrypt hash to `account.password`.

# 3. Email verification
New signups need to verify via `sendVerificationEmail` callback (same mailer). `requireEmailVerification: true` blocks sign-in until verified.
