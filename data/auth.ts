import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';

/**
 * Cached session lookup — avoids repeated getSession calls within a request.
 * This discourages passing session through Server Component trees.
 */
export const getCurrentSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});
