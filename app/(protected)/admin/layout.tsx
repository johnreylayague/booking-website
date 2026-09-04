import { AdminSidebar } from '@/app/(protected)/admin/_components/admin-sidebar';
import { AdminSidebarError } from '@/app/(protected)/admin/_components/admin-sidebar-error';
import { getSessionUserDTO } from '@/services/page-service';
import { getSidebarPagesForUser } from '@/services/page-service';

/**
 * Admin chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 *
 * Sidebar pages are filtered by the user's group membership via auth_group_page.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  const pages = await getSidebarPagesForUser(user?.id);

  if (!user || pages.length === 0) {
    return (
      <div className="flex min-h-screen">
        <AdminSidebarError message="Unable to load sidebar." />
        <div className="flex-1 p-8 overflow-auto">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <AdminSidebar pages={pages} userName={user.name} userEmail={user.email} />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
