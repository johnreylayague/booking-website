import { AdminSidebar } from '@/app/(protected)/admin/_components/admin-sidebar';
import { getSessionUserDTO } from '@/data/auth';
import { getVisiblePagesForUser } from '@/services/page-service';

// NOTE: getSessionUserDTO is called directly from @/data/auth here — not
// through a service — because this layout only reads session identity for
// rendering the sidebar user name/email. No business logic or Prisma queries
// execute here. Auth/access enforcement runs in the parent layout via
// requirePageAccess. This direct data/ import is an acknowledged exception
// to the page → service → data layer chain.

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
