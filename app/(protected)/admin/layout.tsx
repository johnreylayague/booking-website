import { AdminSidebar } from '@/app/(protected)/admin/_components/admin-sidebar';
import { getSessionUserForLayout } from '@/services/auth-service';
import { getVisiblePagesForUser } from '@/services/page-service';

/**
 * Admin chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserForLayout();
  const visiblePages = user ? await getVisiblePagesForUser(user.id) : [];
  const visibleHrefs = Array.from(
    new Set(visiblePages.map((p) => p.pathPattern))
  );
  return (
    <div className="flex min-h-screen">
      <AdminSidebar
        visibleHrefs={visibleHrefs}
        pages={visiblePages}
        userName={user?.name}
        userEmail={user?.email}
      />

      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
