import { Suspense } from 'react';
import { Footer } from '@/components/shared/footer';
import { Navbar } from '@/components/shared/navbar';

interface AppLayoutProps {
  children: React.ReactNode;
}

/**
 * Standard public-facing app layout — wraps a node with the site chrome
 * (Navbar + main + Footer). Used by `app/(protected)/layout.tsx` to render
 * access-denied messages inside the same chrome a normal page would have.
 */
export function AppLayout({ children }: AppLayoutProps) {
  return (
    <>
      <Suspense
        fallback={<div className="h-16 border-b bg-muted/20 animate-pulse" />}
      >
        <Navbar />
      </Suspense>
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
