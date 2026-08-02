import { headers } from 'next/headers';
import { requirePageAccess } from '@/services/page-service';

/**
 * Single shared layout for all protected sections (/admin/**, /staff/**, /customer/**).
 *
 * Reads the URL pathname (injected by proxy.ts as the `x-pathname` header) and
 * runs `requirePageAccess(pathname)`, which:
 *   1. matches the path against the Page table,
 *   2. runs the auth → kind → permission gates,
 *   3. redirects to /forbidden or the per-prefix login route on deny.
 *
 * The sublayouts (admin, staff, customer) handle chrome (sidebar, navbar).
 *
 * Invariant: `proxy.ts` always sets `x-pathname` for any request the protected
 * layout processes (both share the same matcher scope), so the header is
 * guaranteed present.
 */
export default async function ProtectedLayout({
  children,
  test,
}: {
  children: React.ReactNode;
  test: any;
}) {
  const h = await headers();
  const pathname = h.get('x-pathname')!;
  await requirePageAccess(pathname);

  return <>{children}</>;
}
