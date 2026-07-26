import { redirect } from 'next/navigation';
import { getSession } from '@/lib/actions/auth-actions';

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (session) {
    redirect('/'); // Redirect logged-in users to home
  }

  return children;
}
