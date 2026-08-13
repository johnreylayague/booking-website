/**
 * Skeleton shown while <CustomerAuthTabs /> suspends. The tabs component is
 * a Client Component that calls `useSearchParams`, which forces a Suspense
 * boundary at build time (Next.js docs: use-search-params.md §"Prerendering").
 * This fallback keeps the page non-empty during that brief window.
 */
export function CustomerAuthTabsFallback() {
  return (
    <div className="w-full max-w-md space-y-6">
      <div className="bg-muted h-9 w-full animate-pulse rounded-md" />
      <div className="bg-muted h-40 w-full animate-pulse rounded-md" />
    </div>
  );
}
