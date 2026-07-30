import { requireAuth } from '@/lib/auth/actions';
import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';
import { computeUserKind } from '@/lib/auth/user-kind';

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Middleware checks session cookie, requireAuth checks authentication.
  const authSession = await requireAuth();
  const userKind = await computeUserKind(authSession.user.id);

  return (
    <>
      <Navbar user={authSession} userKind={userKind} />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}