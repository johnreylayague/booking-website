import { redirect } from 'next/navigation';
import { AdminSidebar } from '@/components/admin/admin-sidebar';
import { getSessionUserDTO } from '@/data/user-dto';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Middleware checks session cookie, but role verification needs Node runtime
  const session = await getSessionUserDTO();

  if (!session || session.role !== 'admin') {
    redirect('/');
  }

  return (
    <div className="flex min-h-screen">
      <AdminSidebar />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
