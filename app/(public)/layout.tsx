import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';
import { getSession } from '@/lib/actions/auth-actions';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  const user = session ? session.user ?? null : null;

  return (
    <>
      <Navbar user={user} />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
