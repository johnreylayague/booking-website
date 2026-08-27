import { CashierSidebar } from '@/app/(protected)/cashier/_components/cashier-sidebar';
import { PERMISSIONS } from '@/constants/permissions';
import { getSessionUserDTO } from '@/services/page-service';
import { getSidebarPagesForUserByPermission } from '@/services/page-service';

/**
 * Cashier chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 *
 * Sidebar scope is keyed off the `pages.cashier.*` permission namespace
 * (see `getSidebarPagesForUserByPermission`), not the `/cashier` URL prefix,
 * so renaming/moving a cashier route does not silently drop its sidebar entry.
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
    ? await getSidebarPagesForUserByPermission(
        user.id,
        PERMISSIONS.PAGES_CASHIER_NAMESPACE
      )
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
