import 'server-only';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';

export async function getProfile() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;

  return prisma.profile.findUnique({
    where: { userId: session.user.id },
  });
}

export async function createProfile(
  userId: string,
  data: {
    fullName: string;
    email: string;
    phoneNumber: string;
    profileStatus?: ProfileStatus;
  }
) {
  return prisma.profile.create({ data: { userId, ...data } });
}

export async function updateProfile(
  uuid: string,
  data: {
    fullName: string;
    email: string;
    phoneNumber: string;
    profileStatus?: ProfileStatus;
  }
) {
  return prisma.profile.update({
    where: { uuid },
    data,
  });
}
