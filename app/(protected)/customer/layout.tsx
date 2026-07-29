import { requireAuth } from '@/lib/auth/actions';
import { getSession } from '@/lib/actions/auth-actions';
import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Middleware checks session cookie, requireAuth checks authentication
  const [authSession] = await Promise.all([
    requireAuth(),
  ]);

  return (
    <>
      <Navbar user={authSession} />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
