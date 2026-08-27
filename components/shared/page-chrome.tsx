import { Footer } from '@/components/shared/footer';
import { Navbar } from '@/components/shared/navbar';

interface PageChromeProps {
  children: React.ReactNode;
}

/**
 * Wraps a node with the standard site chrome (Navbar + main + Footer).
 * Used by `app/(protected)/layout.tsx` to render access-denied messages
 * inside the same chrome a normal protected page would have.
 */
export function PageChrome({ children }: PageChromeProps) {
  return (
    <>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
