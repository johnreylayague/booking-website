import 'server-only';

import { getSessionUserDTO } from '@/data/auth';

/**
 * Page-access guard for public auth routes.
 *
 * Returns `true` if the user has an active session, `false` otherwise.
 * Logic-only — the caller decides what to do with the result. The layout
 * (not this service) calls `redirect()`.
 *
 * Mirrors `requirePageAccess` in `services/page-service.ts` but inverted:
 * that one throws on deny; this one returns a boolean.
 */
export async function isSignedIn(): Promise<boolean> {
  const user = await getSessionUserDTO();
  return !!user;
}
