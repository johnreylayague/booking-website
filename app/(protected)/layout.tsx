import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { FORBIDDEN_PATH, loginRouteFor } from '@/constants/routes';
import { requirePageAccess } from '@/services/page-service';
import { ActionResult } from '@/lib/utils/action-result';

/**
 * Single shared layout for all protected sections (/admin/**, /staff/**, /customer/**).
 *
 * Reads the URL pathname (injected by proxy.ts as the `x-pathname` header) and
 * runs `requirePageAccess(pathname)`, which:
 *   1. checks the session,
 *   2. fetches the user's permissions,
 *   3. finds the ACTIVE Page row for that exact pathname,
 *   4. checks the user has that page's required permission,
 *   5. returns a `ServiceResult<PageAccessData>`.
 *
 * This layout owns the HTTP outcome:
 *   - `SUCCESS`    → render children
 *   - `UNAUTHORIZED` → redirect to per-prefix login, with `callbackUrl`
 *   - `UNEXPECTED` → throw — fatal error, not a redirect
 *
 * The sublayouts (admin, staff, customer) handle chrome (sidebar, navbar).
 *
 * Invariant: `proxy.ts` always sets `x-pathname` for any request the protected
 * layout processes (both share the same matcher scope), so the header is
 * guaranteed present.
 */
export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const h = await headers();
  const pathname = h.get('x-pathname')!;
  const result = await requirePageAccess(pathname);

  if (result.type === ActionResult.SUCCESS) {
    return <>{children}</>;
  }

  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
  }

  // UNAUTHORIZED → redirect to login with the original path as callback.
  const login = loginRouteFor(pathname) ?? FORBIDDEN_PATH;
  redirect(`${login}?callbackUrl=${encodeURIComponent(pathname)}`);
}
