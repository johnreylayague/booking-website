import Link from 'next/link';

/**
 * In-layout 404 for the /admin/** segment. Triggered by the
 * `app/(protected)/admin/[...slug]/page.tsx` catch-all when a
 * path under /admin has no backing route file.
 *
 * Renders inside `app/(protected)/admin/layout.tsx`, so the
 * admin sidebar stays visible — this 404 is local to the admin
 * area. URL remains at the requested path; response is 404.
 *
 * No props, no data fetching — purely presentational.
 */
export default function AdminNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4">
      <div className="text-center space-y-4">
        <h1 className="text-6xl font-bold">404</h1>
        <h2 className="text-2xl font-semibold">Page not found</h2>
        <p className="text-muted-foreground max-w-md">
          The page you are looking for does not exist in the admin area.
          It may have been moved, renamed, or never created.
        </p>
        <div className="flex gap-4 justify-center pt-4">
          <Link
            href="/admin"
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 bg-primary text-primary-foreground hover:bg-primary/80 h-8 gap-1.5 px-2.5"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
