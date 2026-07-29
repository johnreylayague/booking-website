import { requireStaff } from '@/lib/auth/actions';

export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Middleware checks session cookie, requireStaff checks permissions
  await requireStaff();

  return (
    <div className="flex min-h-screen">
      {/* TODO: Add staff sidebar when staff UI is implemented */}
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
