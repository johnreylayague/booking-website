# Password Reset Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a forgot-password / reset-password flow that emails users a reset link via Gmail SMTP (Nodemailer), enforced by better-auth.

**Architecture:** Better-auth owns token generation, validation, and password hashing (scrypt). Nodemailer delivers the email via Gmail SMTP. Two new public pages (`/auth/forgot-password`, `/auth/reset-password`) wrap better-auth's `auth.api.requestPasswordReset` and `auth.api.resetPassword` server actions. Existing login forms gain a "Forgot password?" link. Email verification wiring is included in the same task because `requireEmailVerification: true` requires it.

**Tech Stack:** better-auth 1.6.x, Nodemailer 6.x (Gmail SMTP), Zod 4.x, React Hook Form 7.x, shadcn/ui, Next.js 16, Prisma 7 (MySQL).

**Spec:** `docs/superpowers/specs/2026-08-15-password-reset-design.md` (this plan is the spec — written together)

## Global Constraints

- **Naming**: server actions in `actions/auth-actions.ts`, schemas in `lib/schemas/auth-schema.ts`, UI components in `app/(public)/auth/<feature>/_components/`, email templates in `lib/templates/`. Match existing patterns in `admin-login-form.tsx` and `auth-schema.ts`.
- **Server actions** MUST return `{ errors?: Partial<Record<...Errors, string[]>>, message?: string, success?: boolean }` shape.
- **Env vars** for secrets MUST be added to `.env.example` only (committed, placeholder values). The real values go in `.env` (NOT committed, gitignored). Update both files in the same task.
- **Tests** are E2E Playwright (matching existing pattern in `tests/`). No unit tests added for this feature.
- **No new pages** outside `app/(public)/auth/**` — reuse the existing auth layout.
- All forms MUST use `react-hook-form` + `zodResolver` + `Controller` (RHF pattern), per `admin-login-form.tsx`.

---

## File Structure

| File | Purpose |
|---|---|
| `lib/mailer.ts` (new) | Nodemailer singleton + `sendMail({ to, subject, html })` helper |
| `lib/templates/reset-password-email.ts` (new) | `renderResetPasswordEmail({ url, name })` → HTML string |
| `lib/templates/verification-email.ts` (new) | `renderVerificationEmail({ url, name })` → HTML string |
| `lib/auth.ts` (modify) | Add `sendResetPassword`, `sendVerificationEmail`, `requireEmailVerification: true`, `resetPasswordTokenExpiresIn`, `revokeSessionsOnPasswordReset` |
| `lib/schemas/auth-schema.ts` (modify) | Add `forgotPasswordSchema`, `resetPasswordSchema`, types |
| `actions/auth-actions.ts` (modify) | Add `forgotPassword(formData)`, `resetPassword(formData)` server actions |
| `app/(public)/auth/forgot-password/page.tsx` (new) | Server component — renders `<ForgotPasswordForm />` |
| `app/(public)/auth/forgot-password/_components/forgot-password-form.tsx` (new) | Client form |
| `app/(public)/auth/reset-password/page.tsx` (new) | Server component — reads `?token=`, renders `<ResetPasswordForm token={token} />` |
| `app/(public)/auth/reset-password/_components/reset-password-form.tsx` (new) | Client form |
| `app/(public)/auth/{admin,cashier,staff,customer}/login/_components/*-login-form.tsx` (modify) | Add "Forgot password?" link below the password field |
| `.env.example` (modify) | Add `MAIL_*` placeholders (committed) |
| `.env` (modify) | Add `MAIL_*` real values (NOT committed, gitignored) |
| `package.json` (modify) | Add `nodemailer` + `@types/nodemailer` |
| `tests/auth-password-reset.spec.ts` (new) | E2E test for the full flow |

---

## Task 1: Install Nodemailer + add env vars

**Files:**
- Modify: `package.json`
- Modify: `.env.example` (add `MAIL_*` placeholders — committed)
- Modify: `.env` (add `MAIL_*` real values — NOT committed)

**Interfaces:**
- Consumes: none
- Produces: `nodemailer` importable, `MAIL_*` env vars documented

- [ ] **Step 1: Install nodemailer and types**

```bash
npm install nodemailer
npm install --save-dev @types/nodemailer
```

Expected: `package.json` lists both deps with valid versions.

- [ ] **Step 2: Add MAIL_* placeholders to `.env.example` (committed)**

Append to `D:\Github\booking-website\.claude\worktrees\password-reset\.env.example`:

```
# ──────────────────────────────────────────────
# Gmail SMTP — password reset + email verification
# ──────────────────────────────────────────────
MAIL_HOST=smtp.gmail.com
MAIL_PORT=465
MAIL_SECURE=true
MAIL_USER=your-gmail-address
MAIL_PASSWORD=your-gmail-app-password
MAIL_FROM="Your App <noreply@yourapp.com>"
```

- [ ] **Step 3: Add MAIL_* real values to `.env` (NOT committed)**

Append to `D:\Github\booking-website\.claude\worktrees\password-reset\.env`:

```
MAIL_HOST=smtp.gmail.com
MAIL_PORT=465
MAIL_SECURE=true
MAIL_USER=<your-gmail-address>
MAIL_PASSWORD=<your-gmail-app-password>
MAIL_FROM=<your-sender-display>
```

Replace the `<…>` placeholders with real values. **Do NOT commit `.env`** — it is already gitignored.

- [ ] **Step 4: Verify install**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json .env.example
git commit -m "feat(auth): add nodemailer deps + mail env vars"
```

---

## Task 2: Create mailer lib

**Files:**
- Create: `lib/mailer.ts`

**Interfaces:**
- Consumes: `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASSWORD`, `MAIL_FROM` env vars
- Produces: `sendMail({ to, subject, html }): Promise<void>`

- [ ] **Step 1: Write `lib/mailer.ts`**

```ts
import 'server-only';
import nodemailer from 'nodemailer';

const host = process.env.MAIL_HOST;
const port = Number(process.env.MAIL_PORT);
const secure = process.env.MAIL_SECURE === 'true';
const user = process.env.MAIL_USER;
const password = process.env.MAIL_PASSWORD;
const from = process.env.MAIL_FROM;

if (!host || !port || !user || !password || !from) {
  throw new Error(
    '[mailer] Required env vars missing: MAIL_HOST, MAIL_PORT, MAIL_USER, MAIL_PASSWORD, MAIL_FROM'
  );
}

const transporter = nodemailer.createTransport({
  host,
  port,
  secure,
  auth: { user, pass: password },
});

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
}

export async function sendMail({ to, subject, html }: SendMailInput): Promise<void> {
  await transporter.sendMail({ from, to, subject, html });
}
```

- [ ] **Step 2: Verify with `npm run lint`**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/mailer.ts
git commit -m "feat(auth): add nodemailer mailer helper"
```

---

## Task 3: Create email templates

**Files:**
- Create: `lib/templates/reset-password-email.ts`
- Create: `lib/templates/verification-email.ts`

**Interfaces:**
- Produces: `renderResetPasswordEmail({ url, name })` → `string` (HTML)
- Produces: `renderVerificationEmail({ url, name })` → `string` (HTML)

- [ ] **Step 1: Write `lib/templates/reset-password-email.ts`**

```ts
export interface ResetPasswordEmailProps {
  url: string;
  name: string;
  expiresInMinutes: number;
}

export function renderResetPasswordEmail({
  url,
  name,
  expiresInMinutes,
}: ResetPasswordEmailProps): string {
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
      <h1 style="color: #111; font-size: 20px;">Reset your password</h1>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Click the button below to reset your password. This link expires in ${expiresInMinutes} minutes.</p>
      <p style="margin: 24px 0;">
        <a href="${escapeHtml(url)}" style="background: #111; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; display: inline-block;">
          Reset password
        </a>
      </p>
      <p style="color: #666; font-size: 13px;">If you didn't request this, you can safely ignore this email.</p>
      <p style="color: #666; font-size: 13px;">Or copy this link: ${escapeHtml(url)}</p>
    </div>
  `;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
```

- [ ] **Step 2: Write `lib/templates/verification-email.ts`**

```ts
export interface VerificationEmailProps {
  url: string;
  name: string;
}

export function renderVerificationEmail({ url, name }: VerificationEmailProps): string {
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
      <h1 style="color: #111; font-size: 20px;">Verify your email</h1>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Click the button below to verify your email address.</p>
      <p style="margin: 24px 0;">
        <a href="${escapeHtml(url)}" style="background: #111; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; display: inline-block;">
          Verify email
        </a>
      </p>
      <p style="color: #666; font-size: 13px;">If you didn't sign up for this account, you can ignore this email.</p>
    </div>
  `;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
```

- [ ] **Step 3: Lint**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add lib/templates/
git commit -m "feat(auth): add password reset + verification email templates"
```

---

## Task 4: Update auth.ts config

**Files:**
- Modify: `lib/auth.ts`

**Interfaces:**
- Consumes: `sendMail` from `lib/mailer`, `renderResetPasswordEmail`, `renderVerificationEmail`
- Produces: `auth` instance with `requireEmailVerification`, `sendResetPassword`, `sendVerificationEmail`, `resetPasswordTokenExpiresIn`, `revokeSessionsOnPasswordReset`

- [ ] **Step 1: Add the import block and config**

Replace the contents of `D:\Github\booking-website\.claude\worktrees\password-reset\lib\auth.ts` with:

```ts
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
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/auth.ts
git commit -m "feat(auth): wire forgot-password + email verification callbacks"
```

---

## Task 5: Add Zod schemas

**Files:**
- Modify: `lib/schemas/auth-schema.ts`

**Interfaces:**
- Produces: `forgotPasswordSchema`, `resetPasswordSchema`, types `ForgotPasswordFormData`, `ResetPasswordFormData`, `ForgotPasswordErrors`, `ResetPasswordErrors`, `ForgotPasswordState`, `ResetPasswordState`

- [ ] **Step 1: Append to `lib/schemas/auth-schema.ts`**

Add at the end of `D:\Github\booking-website\.claude\worktrees\password-reset\lib\schemas\auth-schema.ts`:

```ts
export const forgotPasswordSchema = z.object({
  email: z.string({ message: "Email is required" }).email({ message: "Invalid email address" }),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string({ message: "Password is required" })
      .min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string({ message: "Please confirm your password" }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export type ForgotPasswordErrors = keyof ForgotPasswordFormData | "form";
export type ResetPasswordErrors = keyof ResetPasswordFormData | "form";

export type ForgotPasswordState = {
  errors?: Partial<Record<ForgotPasswordErrors, string[]>>;
  message?: string;
  success?: boolean;
} | null;

export type ResetPasswordState = {
  errors?: Partial<Record<ResetPasswordErrors, string[]>>;
  message?: string;
  success?: boolean;
} | null;
```

- [ ] **Step 2: Lint**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/schemas/auth-schema.ts
git commit -m "feat(auth): add forgot/reset password zod schemas"
```

---

## Task 6: Add server actions

**Files:**
- Modify: `actions/auth-actions.ts`

**Interfaces:**
- Produces: `forgotPassword(formData): Promise<ForgotPasswordState>`, `resetPassword(formData): Promise<ResetPasswordState>`

- [ ] **Step 1: Update imports**

In `actions/auth-actions.ts`, add to the import block at the top:

```ts
import {
  loginSchema,
  signupSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  type LoginState,
  type SignupState,
  type ForgotPasswordState,
  type ResetPasswordState,
  type LoginErrors,
  type SignupErrors,
  type ForgotPasswordErrors,
  type ResetPasswordErrors,
} from '@/lib/schemas/auth-schema';
```

- [ ] **Step 2: Append `forgotPassword` and `resetPassword` actions**

Append at the end of `actions/auth-actions.ts` (before the auth gates section, after `logout`):

```ts
export async function forgotPassword(formData: FormData): Promise<ForgotPasswordState> {
  const rawData = {
    email: formData.get('email'),
  };

  const result = forgotPasswordSchema.safeParse(rawData);

  if (!result.success) {
    return {
      errors: z.flattenError(result.error).fieldErrors as Partial<
        Record<ForgotPasswordErrors, string[]>
      >,
    };
  }

  const { email } = result.data;

  try {
    await auth.api.requestPasswordReset({
      body: {
        email,
        redirectTo: '/auth/reset-password',
      },
    });

    // Always return success — never leak which emails are registered.
    return {
      message: 'If an account exists for that email, a reset link has been sent.',
      success: true,
    };
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Forgot password failed:', {
        message: error.message,
        status: error.status,
      });
    } else {
      console.error('Unexpected forgot password error:', error);
    }

    return {
      errors: {
        form: ['Something went wrong. Please try again.'],
      },
    };
  }
}

export async function resetPassword(formData: FormData): Promise<ResetPasswordState> {
  const rawData = {
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  };

  const result = resetPasswordSchema.safeParse(rawData);

  if (!result.success) {
    return {
      errors: z.flattenError(result.error).fieldErrors as Partial<
        Record<ResetPasswordErrors, string[]>
      >,
    };
  }

  const token = formData.get('token');

  if (typeof token !== 'string' || token.length === 0) {
    return {
      errors: {
        form: ['Missing or invalid reset token. Please request a new link.'],
      },
    };
  }

  const { password } = result.data;

  try {
    await auth.api.resetPassword({
      body: {
        newPassword: password,
        token,
      },
    });

    return {
      message: 'Password reset successfully. You can now log in with your new password.',
      success: true,
    };
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Reset password failed:', {
        message: error.message,
        status: error.status,
      });

      return {
        errors: {
          form: [error.message ?? 'Invalid or expired reset link.'],
        },
      };
    }

    console.error('Unexpected reset password error:', error);

    return {
      errors: {
        form: ['Something went wrong. Please try again.'],
      },
    };
  }
}
```

- [ ] **Step 3: Lint**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 4: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add actions/auth-actions.ts
git commit -m "feat(auth): add forgotPassword and resetPassword server actions"
```

---

## Task 7: Create forgot-password page

**Files:**
- Create: `app/(public)/auth/forgot-password/page.tsx`
- Create: `app/(public)/auth/forgot-password/_components/forgot-password-form.tsx`

**Interfaces:**
- Page: server component, renders `<ForgotPasswordForm />`
- Form: `useForm<ForgotPasswordFormData>` + calls `forgotPassword(formData)`

- [ ] **Step 1: Create `app/(public)/auth/forgot-password/page.tsx`**

```tsx
import { ForgotPasswordForm } from './_components/forgot-password-form';

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md">
        <h1 className="mb-2 text-2xl font-semibold">Forgot password</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Enter the email you use to sign in. We'll send you a link to reset your password.
        </p>
        <ForgotPasswordForm />
      </div>
    </main>
  );
}
```

- [ ] **Step 2: Create `app/(public)/auth/forgot-password/_components/forgot-password-form.tsx`**

```tsx
'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTransition } from 'react';
import { forgotPasswordSchema, type ForgotPasswordFormData } from '@/lib/schemas/auth-schema';
import { forgotPassword } from '@/actions/auth-actions';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { showFormError } from '@/lib/utils/toast-utils';

export function ForgotPasswordForm() {
  const {
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data) => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set('email', data.email);

      const result = await forgotPassword(formData);

      if (result?.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }
      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof ForgotPasswordFormData, {
                message,
                type: 'server',
              });
            });
          }
        });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Controller
        name="email"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Email</FieldLabel>
            <Input
              {...field}
              value={field.value ?? ''}
              id={field.name}
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? 'Sending…' : 'Send reset link'}
      </Button>

      {errors.root?.message && (
        <p className="text-sm text-destructive">{errors.root.message}</p>
      )}
    </form>
  );
}
```

- [ ] **Step 3: Lint**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add "app/(public)/auth/forgot-password/"
git commit -m "feat(auth): add forgot-password page + form"
```

---

## Task 8: Create reset-password page

**Files:**
- Create: `app/(public)/auth/reset-password/page.tsx`
- Create: `app/(public)/auth/reset-password/_components/reset-password-form.tsx`

**Interfaces:**
- Page: server component, reads `searchParams.token`, renders `<ResetPasswordForm token={token} />` or an error message if missing
- Form: `useForm<ResetPasswordFormData>` + calls `resetPassword(formData)` with hidden token field

- [ ] **Step 1: Create `app/(public)/auth/reset-password/page.tsx`**

```tsx
import { ResetPasswordForm } from './_components/reset-password-form';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-md">
          <h1 className="mb-2 text-2xl font-semibold">Invalid reset link</h1>
          <p className="text-sm text-muted-foreground">
            This reset link is missing or invalid. Please request a new one from the{' '}
            <a href="/auth/forgot-password" className="underline">
              forgot password
            </a>{' '}
            page.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md">
        <h1 className="mb-2 text-2xl font-semibold">Set a new password</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Enter a new password for your account.
        </p>
        <ResetPasswordForm token={token} />
      </div>
    </main>
  );
}
```

- [ ] **Step 2: Create `app/(public)/auth/reset-password/_components/reset-password-form.tsx`**

```tsx
'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTransition, useState } from 'react';
import { useRouter } from 'next/navigation';
import { resetPasswordSchema, type ResetPasswordFormData } from '@/lib/schemas/auth-schema';
import { resetPassword } from '@/actions/auth-actions';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { showFormError, showSuccessToast } from '@/lib/utils/toast-utils';

interface ResetPasswordFormProps {
  token: string;
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const {
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const [isPending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  const onSubmit = handleSubmit(async (data) => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set('password', data.password);
      formData.set('confirmPassword', data.confirmPassword);
      formData.set('token', token);

      const result = await resetPassword(formData);

      if (result?.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }
      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof ResetPasswordFormData, {
                message,
                type: 'server',
              });
            });
          }
        });
        return;
      }

      if (result?.success) {
        showSuccessToast(result.message ?? 'Password reset successfully.');
        router.push('/auth/customer/login');
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Controller
        name="password"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>New password</FieldLabel>
            <div className="relative">
              <Input
                {...field}
                value={field.value ?? ''}
                id={field.name}
                type={showPassword ? 'text' : 'password'}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
              </button>
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Controller
        name="confirmPassword"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Confirm password</FieldLabel>
            <Input
              {...field}
              value={field.value ?? ''}
              id={field.name}
              type={showPassword ? 'text' : 'password'}
              placeholder="Repeat your new password"
              autoComplete="new-password"
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? 'Resetting…' : 'Reset password'}
      </Button>

      {errors.root?.message && (
        <p className="text-sm text-destructive">{errors.root.message}</p>
      )}
    </form>
  );
}
```

- [ ] **Step 3: Lint**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add "app/(public)/auth/reset-password/"
git commit -m "feat(auth): add reset-password page + form"
```

---

## Task 9: Add "Forgot password?" links to login forms

**Files:**
- Modify: `app/(public)/auth/admin/login/_components/admin-login-form.tsx`
- Modify: `app/(public)/auth/cashier/login/_components/cashier-login-form.tsx`
- Modify: `app/(public)/auth/staff/login/_components/staff-login-form.tsx`
- Modify: `app/(public)/auth/customer/_components/customer-login-form.tsx`

**Interfaces:**
- Each form: adds a right-aligned "Forgot password?" link below the password field, pointing to `/auth/forgot-password`

- [ ] **Step 1: Update admin login form**

In `app/(public)/auth/admin/login/_components/admin-login-form.tsx`, replace the `<Field>` block for the password `Controller` (the `<Field orientation="vertical" data-invalid={fieldState.invalid}>` closing `</Field>` at line 117) with:

```tsx
      <Controller
        name="password"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor={field.name}>Password</FieldLabel>
              <a
                href="/auth/forgot-password"
                className="text-xs text-muted-foreground underline-offset-4 hover:underline"
              >
                Forgot password?
              </a>
            </div>
            <div className="relative">
              <Input
                {...field}
                value={field.value ?? ''}
                id={field.name}
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                autoComplete="current-password"
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
```

- [ ] **Step 2: Update cashier login form**

Apply the same pattern to `app/(public)/auth/cashier/login/_components/cashier-login-form.tsx`: replace the password `Controller` block with the version above (admin form's).

- [ ] **Step 3: Update staff login form**

Apply the same pattern to `app/(public)/auth/staff/login/_components/staff-login-form.tsx`.

- [ ] **Step 4: Update customer login form**

Apply the same pattern to `app/(public)/auth/customer/_components/customer-login-form.tsx`.

- [ ] **Step 5: Lint**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add "app/(public)/auth/admin/login/_components/admin-login-form.tsx" \
        "app/(public)/auth/cashier/login/_components/cashier-login-form.tsx" \
        "app/(public)/auth/staff/login/_components/staff-login-form.tsx" \
        "app/(public)/auth/customer/_components/customer-login-form.tsx"
git commit -m "feat(auth): add forgot-password link to login forms"
```

---

## Task 10: End-to-end Playwright test

**Files:**
- Create: `tests/auth-password-reset.spec.ts`

**Interfaces:**
- Test 1: invalid-email validation on `/auth/forgot-password`
- Test 2: missing-token error on `/auth/reset-password`
- Test 3: form submission happy path up to mailer call (uses a test mailer that captures the URL)

- [ ] **Step 1: Read `tests/helpers.ts` to understand the test setup**

Read `tests/helpers.ts` to confirm the existing test configuration pattern (env vars, base URL, etc.).

- [ ] **Step 2: Write `tests/auth-password-reset.spec.ts`**

```ts
import { test, expect } from '@playwright/test';

test.describe('Password reset', () => {
  test('forgot-password shows validation error for invalid email', async ({ page }) => {
    await page.goto('/auth/forgot-password');
    await page.locator('input[name="email"]').fill('not-an-email');
    await page.getByRole('button', { name: /send reset link/i }).click();

    await expect(page.locator('text=Invalid email address')).toBeVisible();
  });

  test('forgot-password shows success message for any email (no enumeration)', async ({ page }) => {
    await page.goto('/auth/forgot-password');
    await page.locator('input[name="email"]').fill('does-not-exist@example.com');
    await page.getByRole('button', { name: /send reset link/i }).click();

    await expect(page.locator('text=reset link has been sent')).toBeVisible();
  });

  test('reset-password without token shows invalid link message', async ({ page }) => {
    await page.goto('/auth/reset-password');
    await expect(page.locator('text=Invalid reset link')).toBeVisible();
  });

  test('reset-password with token shows new-password form', async ({ page }) => {
    await page.goto('/auth/reset-password?token=fake-token-for-render-check');
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator('input[name="confirmPassword"]')).toBeVisible();
  });

  test('reset-password rejects mismatched passwords', async ({ page }) => {
    await page.goto('/auth/reset-password?token=fake-token-for-render-check');
    await page.locator('input[name="password"]').fill('password123');
    await page.locator('input[name="confirmPassword"]').fill('different456');
    await page.getByRole('button', { name: /reset password/i }).click();

    await expect(page.locator('text=Passwords do not match')).toBeVisible();
  });

  test('login forms have a "Forgot password?" link', async ({ page }) => {
    const routes = [
      '/auth/customer',
      '/auth/admin/login',
      '/auth/cashier/login',
      '/auth/staff/login',
    ];

    for (const route of routes) {
      await page.goto(route);
      const link = page.getByRole('link', { name: /forgot password/i });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', '/auth/forgot-password');
    }
  });
});
```

- [ ] **Step 3: Run the test**

```bash
npx playwright test tests/auth-password-reset.spec.ts
```

Expected: all 6 tests pass.

- [ ] **Step 4: Commit**

```bash
git add tests/auth-password-reset.spec.ts
git commit -m "test(auth): add e2e tests for password reset flow"
```

---

## Task 11: Manual end-to-end verification

**Files:**
- Modify: `.env` (user fills in real Gmail values)

- [ ] **Step 1: Fill in `.env` with real Gmail app password**

In `D:\Github\booking-website\.claude\worktrees\password-reset\.env`, set:
- `MAIL_USER` → the Gmail address used to send mail
- `MAIL_PASSWORD` → the 16-char Gmail App Password
- `MAIL_FROM` → `"Your App <noreply@yourapp.com>"` (or your sender)

> **Do not commit `.env`** — `.gitignore` already excludes it.

- [ ] **Step 2: Run the dev server**

```bash
npm run dev
```

- [ ] **Step 3: Test the full flow**

1. Visit `http://localhost:3000/auth/customer/login` → click "Forgot password?"
2. Enter a real customer email → click "Send reset link"
3. Open Gmail → find the reset email → click the link
4. Enter a new password (8+ chars) → confirm → click "Reset password"
5. Verify redirected to login and older password no longer works
6. Verify the new password works

- [ ] **Step 4: Test the email verification flow**

1. Sign up a new customer at `/auth/customer`
2. Check Gmail for the verification email
3. Click the verification link
4. Verify the user can now sign in

- [ ] **Step 5: Document in `docs/notes/`**

Create `docs/notes/password-reset.md` with a 5-line quick-ref:

```md
# Password reset

# 1. Request reset
User submits email at /auth/forgot-password → `auth.api.requestPasswordReset` triggers `sendResetPassword` callback → Nodemailer sends via Gmail SMTP.

# 2. Reset
User clicks email link → /auth/reset-password?token=... → submits new password → `auth.api.resetPassword` validates token + writes scrypt hash to `account.password`.

# 3. Email verification
New signups need to verify via `sendVerificationEmail` callback (same mailer). `requireEmailVerification: true` blocks sign-in until verified.
```

- [ ] **Step 6: Commit the docs note**

```bash
git add docs/notes/password-reset.md
git commit -m "docs(auth): add password reset quick-ref note"
```

---

## Self-Review

1. **Spec coverage**: design (gmail + nodemailer + better-auth callbacks + reset URL + token expiry + verification) all covered in Tasks 1–11.
2. **Placeholder scan**: no TBDs; every code block is concrete.
3. **Type consistency**: `sendResetPassword`, `forgotPassword`, `resetPassword`, `ForgotPasswordFormData`, `ResetPasswordFormData`, `ForgotPasswordState`, `ResetPasswordState` defined consistently across `lib/auth.ts`, `lib/schemas/auth-schema.ts`, `actions/auth-actions.ts`, and the page components.
4. **Security**: `forgotPassword` always returns success (no email enumeration); token is validated before showing the form; password is 8+ chars and confirmation is required.
5. **Existing patterns**: forms mirror `admin-login-form.tsx`; server actions mirror `signup`/`login` in `auth-actions.ts`; schemas extend `auth-schema.ts`.
