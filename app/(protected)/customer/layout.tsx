import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';
import { getCurrentSession } from '@/lib/auth/session';
import { computeUserKind } from '@/lib/auth/user-kind';

/**
 * Customer chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)`.
 */
export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();
  const userKind = session?.user
    ? await computeUserKind(session.user.id)
    : 'guest';

  return (
    <>
      <Navbar user={session} userKind={userKind} />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
