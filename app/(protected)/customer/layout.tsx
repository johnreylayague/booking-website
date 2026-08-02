import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';
import { getSessionUserDTO } from '@/data/auth';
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
  const user = await getSessionUserDTO();
  const userKind = user
    ? await computeUserKind(user.id)
    : 'guest';

  return (
    <>
      <Navbar user={user} userKind={userKind} />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
