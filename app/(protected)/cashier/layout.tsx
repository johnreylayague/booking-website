import { CashierSidebar } from '@/app/(protected)/cashier/_components/cashier-sidebar';
import { getSessionUserForLayout } from '@/services/auth-service';
import { getVisiblePagesForUser } from '@/services/page-service';

/**
 * Cashier chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 */
export default async function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserForLayout();
  const visiblePages = user ? await getVisiblePagesForUser(user.id) : [];
  const cashierPages = visiblePages.filter((p) =>
    p.pathPattern.startsWith('/cashier')
  );
  const visibleHrefs = cashierPages.map((p) => p.pathPattern);

  return (
    <div className="flex min-h-screen">
      <CashierSidebar
        visibleHrefs={visibleHrefs}
        pages={cashierPages}
        userName={user?.name}
        userEmail={user?.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
