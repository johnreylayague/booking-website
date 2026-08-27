import { CashierSidebar } from '@/app/(protected)/cashier/_components/cashier-sidebar';
import { CashierSidebarError } from '@/app/(protected)/cashier/_components/cashier-sidebar-error';
import { PERMISSIONS } from '@/constants/permissions';
import { getSidebarPagesForUserByPermission } from '@/services/page-service';
import { ActionResult } from '@/utils/action-result';

/**
 * Cashier chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 *
 * Sidebar scope is keyed off the `pages.cashier.*` permission namespace
 * (see `getSidebarPagesForUserByPermission`), not the `/cashier` URL prefix,
 * so renaming/moving a cashier route does not silently drop its sidebar entry.
 *
 * Defensive `if` chain per `docs/notes/error-ui-pattern.md` — UNAUTHORIZED
 * and FORBIDDEN don't reach here normally (layout redirects first) but catch
 * contract drift.
 */
export default async function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const result = await getSidebarPagesForUserByPermission(
    PERMISSIONS.PAGES_CASHIER_NAMESPACE
  );

  if (result.type === ActionResult.UNAUTHORIZED) {
    return (
      <div className="flex min-h-screen">
        <CashierSidebarError message={result.message} />
        <div className="flex-1 p-8 overflow-auto">{children}</div>
      </div>
    );
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return (
      <div className="flex min-h-screen">
        <CashierSidebarError message={result.message} />
        <div className="flex-1 p-8 overflow-auto">{children}</div>
      </div>
    );
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return (
      <div className="flex min-h-screen">
        <CashierSidebarError message={result.message} />
        <div className="flex-1 p-8 overflow-auto">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <CashierSidebar
        pages={result.data.pages}
        userName={result.data.user.name}
        userEmail={result.data.user.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
