import { AdminSidebar } from '@/app/(protected)/admin/_components/admin-sidebar';
import { getSessionUserDTO } from '@/data/auth';
import { getVisiblePagesForUser } from '@/services/page-service';

// NOTE: getSessionUserDTO is called directly from data/auth here rather than
// via a service because this layout only reads session identity for UI rendering
// (user name/email in sidebar). No business logic or Prisma queries are
// executed in this component. The auth/access enforcement happens in the
// parent layout via requirePageAccess.

/**
 * Admin chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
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
