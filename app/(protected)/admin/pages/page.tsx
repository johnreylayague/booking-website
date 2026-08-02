import { getSessionUserDTO } from '@/data/auth';
import { getAllPagesForAdmin, getPageRbacCapabilities } from '@/services/page-service';
import { getPermissionsLookup } from '@/lib/queries/rbac';
import { withErrorHandling } from '@/lib/queries/errors';
import { PagesTab } from './_components/pages-tab';

export default async function AdminPagesPage() {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/pages') which checks the Page table row.
  const user = await getSessionUserDTO();
  if (!user) {
    // Parent layout already redirects, but guard for type narrowing.
    throw new Error('Unreachable');
  }

  const userId = user.id;
  const capabilities = await getPageRbacCapabilities(userId);

  const pages = await withErrorHandling(getAllPagesForAdmin, 'getAllPagesForAdmin');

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
