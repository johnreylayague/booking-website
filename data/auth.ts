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

/**
 * Slim session-user DTO. Same shape as `SessionUserDTO` in lib/dto/user.ts —
 * kept here to avoid a round-trip through `lib/dto/` for callers that just
 * need the basic user fields.
 */
export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
}

export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await getCurrentSession();
  if (!session?.user) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}
