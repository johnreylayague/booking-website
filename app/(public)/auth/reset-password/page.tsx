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
