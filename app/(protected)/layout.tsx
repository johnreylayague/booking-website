import { headers } from 'next/headers';
import { requirePageAccess } from '@/lib/auth/page-gate';
import { PROTECTED_PREFIXES } from '@/constants/routes';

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
 */
export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const h = await headers();
  const pathname = h.get('x-pathname') ?? PROTECTED_PREFIXES.ADMIN;
  await requirePageAccess(pathname);

  return <>{children}</>;
}
