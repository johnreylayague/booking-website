import { redirect } from 'next/navigation';
import { getAuthState } from '@/services/auth-service';

/**
 * Shared layout for all auth pages under `app/(public)/auth/**`.
 *
 * If the user is already signed in, redirect to their role-specific
 * dashboard (admin → /admin, staff → /staff, customer → /customer,
 * no dashboard permission → /). The middleware (`proxy.ts`)
 * deliberately does not cover `/auth/*`, so this layout is the only
 * line of defense.
 *
 * `redirect()` throws NEXT_REDIRECT — must be called BEFORE the JSX return,
 * exactly like the protected layout's deny redirect.
 */
export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const state = await getAuthState();
  if (state.signedIn) {
    redirect(state.dashboard);
  }
  return <>{children}</>;
}
