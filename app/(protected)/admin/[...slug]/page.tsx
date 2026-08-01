import { notFound } from 'next/navigation';

/**
 * Catch-all for /admin/** paths that have no backing route file
 * (e.g. /admin/test — a sidebar link whose `page` row exists but
 * whose app/(protected)/admin/<slug>/page.tsx was never written).
 *
 * Calls `notFound()` to trigger the closest not-found boundary
 * (`app/(protected)/admin/not-found.tsx`). Next.js renders that
 * boundary inside the admin layout, so the sidebar stays visible
 * while the URL remains at the requested path with a 404 response.
 */
export default function AdminCatchAll() {
  notFound();
}
