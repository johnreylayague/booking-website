import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';
import { getSession } from '@/lib/actions/auth-actions';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  return (
    <>
      <Navbar user={session} />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
