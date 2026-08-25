import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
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

      await tx.profile.update({
        where: { uuid: profile.uuid },
        data: { groupId: customersGroup.id },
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

export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await getCurrentSession();
  if (!session?.user) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}
