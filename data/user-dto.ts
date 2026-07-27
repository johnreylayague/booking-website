import 'server-only';
import { prisma } from '@/lib/prisma';
import { getCurrentSession } from './auth';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';

class UserDTO {
  id: string;
  name: string;
  email: string;

  constructor(user: { id: string; name: string; email: string }) {
    this.id = user.id;
    this.name = user.name;
    this.email = user.email;
  }
}

class ProfileDTO {
  uuid: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  profileStatus: ProfileStatus;

  constructor(profile: {
    uuid: string;
    fullName: string;
    email: string;
    phoneNumber: string | null;
    profileStatus: ProfileStatus;
  }) {
    this.uuid = profile.uuid;
    this.fullName = profile.fullName;
    this.email = profile.email;
    this.phoneNumber = profile.phoneNumber;
    this.profileStatus = profile.profileStatus;
  }
}

/**
 * Minimal user info from better-auth session.
 * Use for components that only need basic user identification (e.g., Navbar).
 */
export async function getUserDTO() {
  const session = await getCurrentSession();
  if (!session?.user) throw new Error('Unauthorized');

  return new UserDTO(session.user);
}

/**
 * Profile DTO — returns only the fields needed by the profile page.
 * Never exposes internal fields like userId or raw Prisma enums.
 */
export async function getProfileDTO() {
  const session = await getCurrentSession();
  if (!session?.user?.id) throw new Error('Unauthorized');

  const profile = await prisma.profile.findUnique({
    where: { userId: session.user.id },
  });

  if (!profile) throw new Error('Profile not found');

  return new ProfileDTO(profile);
}
