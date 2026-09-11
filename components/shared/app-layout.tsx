import { Suspense } from 'react';
import { Footer } from '@/components/shared/footer';
import { Navbar } from '@/components/shared/navbar';
import { Skeleton } from '@/components/ui/skeleton';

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
        fallback={
          <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
            <div className="container flex h-16 items-center justify-between">
              <div className="flex items-center gap-2">
                <Skeleton className="size-6 rounded bg-zinc-200 dark:bg-zinc-800" />
                <Skeleton className="h-5 w-28 bg-zinc-200 dark:bg-zinc-800" />
              </div>
              <nav className="hidden md:flex items-center gap-6">
                <Skeleton className="h-4 w-12 bg-zinc-200 dark:bg-zinc-800" />
                <Skeleton className="h-4 w-16 bg-zinc-200 dark:bg-zinc-800" />
              </nav>
              <div className="hidden md:flex items-center gap-4">
                <Skeleton className="h-8 w-24 bg-zinc-200 dark:bg-zinc-800" />
              </div>
            </div>
          </header>
        }
      >
        <Navbar />
      </Suspense>
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
  