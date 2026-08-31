import { StaffSidebar } from '@/app/(protected)/staff/_components/staff-sidebar';
import { StaffSidebarError } from '@/app/(protected)/staff/_components/staff-sidebar-error';
import { PERMISSIONS } from '@/constants/permissions';
import { getSidebarPagesForUserByPermission } from '@/services/page-service';
import { ActionResult } from '@/utils/action-result';

/**
 * Staff chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 *
 * Sidebar scope is keyed off the `pages.staff.*` permission namespace
 * (see `getSidebarPagesForUserByPermission`), not the `/staff` URL prefix,
 * so renaming/moving a staff route does not silently drop its sidebar entry.
 */
export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const result = await getSidebarPagesForUserByPermission(
    PERMISSIONS.PAGES_STAFF_NAMESPACE
  );

  if (result.type === ActionResult.UNAUTHORIZED) {
    return (
      <div className="flex min-h-screen">
        <StaffSidebarError message={result.message} />
        <div className="flex-1 p-8 overflow-auto">{children}</div>
      </div>
    );
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return (
      <div className="flex min-h-screen">
        <StaffSidebarError message={result.message} />
        <div className="flex-1 p-8 overflow-auto">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <StaffSidebar
        pages={result.data.pages}
        userName={result.data.user.name}
        userEmail={result.data.user.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
