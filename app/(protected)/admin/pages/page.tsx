import { can } from '@/lib/auth/permissions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import { getCurrentSession } from '@/lib/auth/session';
import { getAllPages } from '@/lib/queries/pages';
import { getPermissionsLookup } from '@/lib/queries/rbac';
import { withErrorHandling } from '@/lib/queries/errors';
import { PagesTab } from './_components/pages-tab';

export default async function AdminPagesPage() {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/pages') which checks the Page table row.
  const session = await getCurrentSession();
  if (!session?.user) {
    // Parent layout already redirects, but guard for type narrowing.
    throw new Error('Unreachable');
  }

  const userId = session.user.id;
  const [canCreate, canUpdate, canDelete] = await Promise.all([
    can(userId, PERMISSIONS.RBAC_CREATE),
    can(userId, PERMISSIONS.RBAC_UPDATE),
    can(userId, PERMISSIONS.RBAC_DELETE),
  ]);

  const capabilities = { canCreate, canUpdate, canDelete };

  const pages = await withErrorHandling(getAllPages, 'getAllPages');

  // Permission options power the selectable list in the Add/Edit Page dialog
  // (mirrors the /admin/rbac permissions modal).
  const permissionsLookup = await withErrorHandling(
    getPermissionsLookup,
    'getPermissionsLookup'
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pages</h1>
        <p className="text-muted-foreground">
          Manage which URL requires which permission. The universal
          page-access gate reads from this table.
        </p>
      </div>

      <PagesTab
        pages={pages}
        permissionsLookup={permissionsLookup}
        capabilities={capabilities}
      />
    </div>
  );
}
