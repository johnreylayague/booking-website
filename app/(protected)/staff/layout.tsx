import { StaffSidebar } from '@/app/(protected)/staff/_components/staff-sidebar';
import { getSessionUserForLayout } from '@/services/auth-service';
import { getVisiblePagesForUser } from '@/services/page-service';

/**
 * Staff chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 */
export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserForLayout();
  const allPages = user ? await getVisiblePagesForUser(user.id) : [];

  // Filter to only /staff/** entries (exact /staff or anything nested under it).
  const staffPages = allPages.filter(
    (p) => p.pathPattern === '/staff' || p.pathPattern.startsWith('/staff/')
  );
  const visibleHrefs = Array.from(
    new Set(staffPages.map((p) => p.pathPattern))
  );

  return (
    <div className="flex min-h-screen">
      <StaffSidebar
        visibleHrefs={visibleHrefs}
        pages={staffPages}
        userName={user?.name}
        userEmail={user?.email}
      />

      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
