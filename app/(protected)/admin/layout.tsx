import { AdminSidebar } from '@/components/admin/admin-sidebar';
import { requireAdmin } from '@/lib/auth/actions';
import { getUserPermissions, hasPermission } from '@/lib/auth/permissions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';

/**
 * Pages gated by `pages.<x>` permissions. The Dashboard (`/admin`)
 * is always visible to anyone who passes `requireAdmin`.
 */
const ADMIN_PAGE_PERMS: Array<{ href: string; perm: typeof PERMISSIONS.PAGES_COURTS }> = [
  { href: '/admin/courts', perm: PERMISSIONS.PAGES_COURTS },
  { href: '/admin/availability', perm: PERMISSIONS.PAGES_AVAILABILITY },
  { href: '/admin/bookings', perm: PERMISSIONS.PAGES_BOOKINGS },
  { href: '/admin/rbac', perm: PERMISSIONS.PAGES_RBAC },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Middleware checks session cookie, requireAdmin checks permissions.
  const session = await requireAdmin();

  // Compute visibility for the per-page nav items server-side.
  // Users with `pages.*` (admins) see everything; users with specific
  // `pages.<x>` permissions see only what they're granted.
  const userId = session.user.id;
  const perms = await getUserPermissions(userId);

  const visibleHrefs = ['/admin', ...ADMIN_PAGE_PERMS.map((p) => p.href)].filter(
    (href) => {
      const required = ADMIN_PAGE_PERMS.find((p) => p.href === href);
      if (!required) return true; // Dashboard always visible to admins
      return hasPermission(perms, required.perm);
    }
  );

  return (
    <div className="flex min-h-screen">
      <AdminSidebar
        visibleHrefs={visibleHrefs}
        userName={session.user.name}
        userEmail={session.user.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}