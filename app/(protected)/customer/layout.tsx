import { redirect } from 'next/navigation';
import { getSessionUserDTO } from '@/data/user-dto';
import { getSession } from '@/lib/actions/auth-actions';
import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Middleware checks session cookie, but role verification needs Node runtime
  const [sessionUser, session] = await Promise.all([
    getSessionUserDTO(),
    getSession(),
  ]);

  if (!sessionUser || sessionUser.role !== 'customer') {
    redirect('/');
  }

  return (
    <>
      <Navbar user={session} />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
