import { Footer } from '@/components/shared/footer';
import { Navbar } from '@/components/shared/navbar';

interface SiteShellProps {
  children: React.ReactNode;
}

/**
 * Standard site shell — wraps a node with the public-facing chrome
 * (Navbar + main + Footer). Used by `app/(protected)/layout.tsx` to render
 * access-denied messages inside the same chrome a normal page would have.
 */
export function SiteShell({ children }: SiteShellProps) {
  return (
    <>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
