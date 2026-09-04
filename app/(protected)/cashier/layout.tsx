import { CashierSidebar } from '@/app/(protected)/cashier/_components/cashier-sidebar';
import { CashierSidebarError } from '@/app/(protected)/cashier/_components/cashier-sidebar-error';
import {
  getSessionUserDTO,
  getSidebarPagesForUser,
} from '@/services/page-service';

/**
 * Cashier chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 *
 * Sidebar pages are filtered by the user's group membership via auth_group_page.
 */
export default async function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  const pages = await getSidebarPagesForUser(user?.id);

  if (!user || pages.length === 0) {
    return (
      <div className="flex min-h-screen">
        <CashierSidebarError message="Unable to load sidebar." />
        <div className="flex-1 p-8 overflow-auto">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <CashierSidebar
        pages={pages}
        userName={user.name}
        userEmail={user.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
