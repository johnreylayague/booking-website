import { redirect } from 'next/navigation';
import { getSessionUserDTO } from '@/data/auth';

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();

  if (user) {
    redirect('/'); // Redirect logged-in users to home
  }

  return children;
}
