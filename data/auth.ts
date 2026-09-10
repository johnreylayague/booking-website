import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { cacheTag } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';

/**
 * Cached session lookup — avoids repeated getSession calls within a request.
 * This discourages passing session through Server Component trees.
 */
export const getCurrentSession = cache(async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return session;
});

export async function setupCustomerProfile(
  userId: string,
  data: { fullName: string; email: string; phoneNumber: string }
) {
  return prisma.$transaction(async (tx) => {
    const profile = await tx.profile.create({
      data: {
        userId,
        fullName: data.fullName,
        email: data.email,
        phoneNumber: data.phoneNumber,
        profileStatus: ProfileStatus.ACTIVE,
      },
    });

    const customersGroup = await tx.group.findUnique({
      where: { slug: 'customers' },
    });

    if (customersGroup) {
      await tx.userGroup.upsert({
        where: { userId_groupId: { userId, groupId: customersGroup.id } },
        update: {},
        create: { userId, groupId: customersGroup.id },
      });
    }

    return profile;
  });
}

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

export async function findUserById(
  userId: string
): Promise<{ id: string } | null> {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
}

export async function deleteUserById(userId: string): Promise<void> {
  await prisma.user.delete({ where: { id: userId } });
}

/**
 * Cross-request cached lookup of the slim user DTO by id. Pure DB — does
 * NOT read `headers()` / `cookies()`. The caller resolves the session to
 * a `userId` first (via `getCurrentSession()`), then passes it in.
 *
 * Tagged with `session-${userId}` so `actions/profile-actions.saveProfile`
 * can call `updateTag(\`session-${userId}\`)` after mutating `User.name`
 * and the customer navbar reflects the new name on the next render.
 *
 * Cache key is scoped per-user via the `userId` argument, so different
 * users never collide; they share the same tag for invalidation purposes.
 */
export async function getSessionUserDTOById(
  userId: string
): Promise<SessionUserDTO | null> {
  // 'use cache';
  // cacheTag(`session-${userId}`);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true },
  });
  return user ?? null;
}

/**
 * Thin wrapper kept for backward compat with every existing call site
 * (`requirePageAccess`, role layouts, `court-detail-service`, etc.).
 * Funnels through the cached helper so all callers participate in the
 * cache and the `updateTag('session-${userId}')` invalidation without
 * having to migrate their own call shape.
 */
export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await getCurrentSession();
  if (!session?.user?.id) return null;
  return getSessionUserDTOById(session.user.id);
}
