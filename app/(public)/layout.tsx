import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';
import { getSessionUserDTO } from '@/data/auth';
import { computeUserKind } from '@/lib/auth/user-kind';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  const userKind = await computeUserKind(user?.id);

  return (
    <>
      <Navbar user={user} userKind={userKind} />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}