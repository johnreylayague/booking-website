import { redirect } from 'next/navigation';
import { getSessionUserDTO } from '@/data/user-dto';

export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Middleware checks session cookie, but role verification needs Node runtime
  const session = await getSessionUserDTO();

  if (!session || session.role !== 'staff') {
    redirect('/');
  }

  return (
    <div className="flex min-h-screen">
      {/* TODO: Add staff sidebar when staff UI is implemented */}
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
