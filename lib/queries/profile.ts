import { prisma } from '@/lib/prisma';

export async function getProfile() {
  return prisma.profile.findFirst({
    include: { profileStatus: true },
  });
}

export async function createProfile(data: {
  fullName: string;
  email: string;
  phoneNumber: string;
  profileStatusId: number;
}) {
  return prisma.profile.create({ data });
}

export async function updateProfile(
  uuid: string,
  data: {
    fullName: string;
    email: string;
    phoneNumber: string;
    profileStatusId?: number;
  }
) {
  return prisma.profile.update({
    where: { uuid },
    data,
  });
}
