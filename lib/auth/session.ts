import { auth } from '@/lib/auth';
import { headers } from 'next/headers';

type SessionUser = {
  id: string;
  email: string;
  name: string;
  image?: string | null;
};

/**
 * Get current session. Use this instead of calling auth.api.getSession() directly.
 * Centralizes session retrieval for consistency.
 */
export async function getCurrentSession() {
  return auth.api.getSession({ headers: await headers() });
}

/**
 * Get current user from session. Returns null if not authenticated.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getCurrentSession();
  return session?.user ?? null;
}
