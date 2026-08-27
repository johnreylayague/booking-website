import { StaffSidebar } from '@/app/(protected)/staff/_components/staff-sidebar';
import { getSessionUserDTO } from '@/services/page-service';
import { getSidebarPagesForUser } from '@/services/page-service';

/**
 * Staff chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 */
export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  const staffPages = user
    ? await getSidebarPagesForUser(user.id, '/staff')
    : [];

  return (
    <div className="flex min-h-screen">
      <StaffSidebar
        pages={staffPages}
        userName={user?.name}
        userEmail={user?.email}
      />

      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
