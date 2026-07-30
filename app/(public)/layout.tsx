import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';
import { getSession } from '@/lib/actions/auth-actions';
import { computeUserKind } from '@/lib/auth/user-kind';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  const userKind = await computeUserKind(session?.user?.id);

  return (
    <>
      <Navbar user={session} userKind={userKind} />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}