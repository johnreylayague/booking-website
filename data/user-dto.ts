import { getCurrentSession } from '@/lib/auth/session';
import type { SessionUserDTO } from '@/lib/dto/user';

export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await getCurrentSession();
  if (!session?.user) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}
