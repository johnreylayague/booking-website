import { getSession } from '@/lib/actions/auth-actions';
import { redirect } from 'next/navigation';
import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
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
