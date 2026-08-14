import { ForgotPasswordForm } from './_components/forgot-password-form';

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md">
        <h1 className="mb-2 text-2xl font-semibold">Forgot password</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Enter the email you use to sign in. We&apos;ll send you a link to reset your password.
        </p>
        <ForgotPasswordForm />
      </div>
    </main>
  );
}
