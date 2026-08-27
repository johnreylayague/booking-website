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
  console.log('========================================');
  console.log('CashierLayout rendering');
  console.log('========================================');
  const user = await getSessionUserDTO();
  const cashierPages = user
    ? await getSidebarPagesForUser(user.id, '/cashier')
    : [];
  console.log('cashierPages:', cashierPages);
  console.log('========================================');
  console.log('CashierLayout done');
  console.log('========================================');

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
