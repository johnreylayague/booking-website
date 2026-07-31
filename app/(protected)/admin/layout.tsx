import { AdminSidebar } from '@/components/admin/admin-sidebar';
import { getCurrentSession } from '@/lib/auth/session';
import { getVisiblePagesForUser } from '@/lib/auth/page-gate';

/**
 * Admin chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();
  const visiblePages = session?.user
    ? await getVisiblePagesForUser(session.user.id)
    : [];
  const visibleHrefs = Array.from(
    new Set(['/admin', ...visiblePages.map((p) => p.pathPattern)])
  );

  return (
    <div className="flex min-h-screen">
      <AdminSidebar
        visibleHrefs={visibleHrefs}
        pages={visiblePages}
        userName={session?.user?.name}
        userEmail={session?.user?.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
