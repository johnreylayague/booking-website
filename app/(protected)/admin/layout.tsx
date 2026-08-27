import { AdminSidebar } from '@/app/(protected)/admin/_components/admin-sidebar';
import { AdminSidebarError } from '@/app/(protected)/admin/_components/admin-sidebar-error';
import { PERMISSIONS } from '@/constants/permissions';
import { getSidebarPagesForUserByPermission } from '@/services/page-service';
import { ActionResult } from '@/utils/action-result';

/**
 * Admin chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 *
 * Sidebar scope is keyed off the `pages.admin.*` permission namespace
 * (see `getSidebarPagesForUserByPermission`), not the `/admin` URL prefix,
 * so renaming/moving an admin route does not silently drop its sidebar entry.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const result = await getSidebarPagesForUserByPermission(
    PERMISSIONS.PAGES_ADMIN_NAMESPACE
  );

  if (result.type === ActionResult.UNAUTHORIZED) {
    return (
      <div className="flex min-h-screen">
        <AdminSidebarError message={result.message} />
        <div className="flex-1 p-8 overflow-auto">{children}</div>
      </div>
    );
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return (
      <div className="flex min-h-screen">
        <AdminSidebarError message={result.message} />
        <div className="flex-1 p-8 overflow-auto">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <AdminSidebar
        pages={result.data.pages}
        userName={result.data.user.name}
        userEmail={result.data.user.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
