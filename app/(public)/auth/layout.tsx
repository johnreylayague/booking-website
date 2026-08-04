import { redirect } from 'next/navigation';
import { isSignedIn } from '@/services/auth-service';

/**
 * Shared layout for all auth pages under `app/(public)/auth/**`.
 *
 * Mirrors `app/(protected)/layout.tsx`'s gate-then-render pattern: if the
 * user is already signed in, redirect to '/' so the login form is never
 * shown. The middleware (`proxy.ts`) deliberately does not cover `/auth/*`,
 * so this layout is the only line of defense.
 *
 * `redirect()` throws NEXT_REDIRECT — must be called BEFORE the JSX return,
 * exactly like the protected layout's deny redirect.
 */
export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const signedIn = await isSignedIn();
  if (signedIn) {
    redirect('/');
  }
  return <>{children}</>;
}
