import { getSession } from '@/lib/actions/auth-actions';
import { redirect } from 'next/navigation';
import { AdminSidebar } from '@/components/admin/admin-sidebar';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (!session) {
    redirect('/');
  }

  // TODO: Add admin role check when roles are implemented
  // const isAdmin = session.user.role === 'ADMIN';
  // if (!isAdmin) redirect('/');

  return (
    <div className="flex min-h-screen">
      <AdminSidebar />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
