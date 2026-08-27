import { CashierSidebar } from '@/app/(protected)/cashier/_components/cashier-sidebar';
import { getSessionUserDTO } from '@/services/page-service';
import { getSidebarPagesForUser } from '@/services/page-service';

/**
 * Cashier chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 */
export default async function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  const cashierPages = user
    ? await getSidebarPagesForUser(user.id, '/cashier')
    : [];

  return (
    <div className="flex min-h-screen">
      <CashierSidebar
        pages={cashierPages}
        userName={user?.name}
        userEmail={user?.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
