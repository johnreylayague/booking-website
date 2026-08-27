import { headers } from 'next/headers';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { NotFoundOrDashboard } from '@/components/shared/error/not-found-or-dashboard';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { Footer } from '@/components/shared/footer';
import { Navbar } from '@/components/shared/navbar';
import { FORBIDDEN_PATH, loginRouteFor } from '@/constants/routes';
import { requirePageAccess } from '@/services/page-service';
import { ActionResult } from '@/utils/action-result';

/**
 * Single shared layout for all protected sections (/admin/**, /staff/**, /customer/**).
 *
 * Reads the URL pathname (injected by proxy.ts as the `x-pathname` header) and
 * runs `requirePageAccess(pathname)`. Renders an inline message component per
 * result type so users see *why* they can't access the page instead of being
 * silently redirected:
 *
 *   - `'success'`           → render children
 *   - `'unauthorized'`      → SessionExpired with per-prefix login link
 *   - `'no_matching_page'`  → NotFoundOrDashboard (links to role dashboard)
 *   - `'forbidden'`         → AccessDenied
 *   - default (unexpected)  → UnexpectedError — fail closed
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

  const wrap = (node: React.ReactNode) => (
    <>
      <Navbar />
      <main className="flex-1">{node}</main>
      <Footer />
    </>
  );

  switch (result.type) {
    case ActionResult.SUCCESS:
      return <>{children}</>;

    case ActionResult.UNAUTHORIZED: {
      const login = loginRouteFor(pathname) ?? FORBIDDEN_PATH;
      const loginHref = `${login}?callbackUrl=${encodeURIComponent(pathname)}`;
      return wrap(<SessionExpired loginHref={loginHref} />);
    }

    case ActionResult.NO_MATCHING_PAGE:
      return wrap(
        <NotFoundOrDashboard
          pathname={pathname}
          userPerms={result.data.perms}
        />
      );

    case ActionResult.FORBIDDEN:
      return wrap(<AccessDenied />);

    default:
      return wrap(
        <UnexpectedError message="Access check returned an unexpected result." />
      );
  }
}
