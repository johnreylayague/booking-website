import 'server-only';
import { createProfile, getProfile } from '@/data/profile';
import { getCurrentSession } from '@/data/auth';
import { prisma } from '@/lib/prisma';
import { ActionResult } from '@/utils/action-result';
import type {
  SuccessResult,
  UnexpectedResult,
  UnauthorizedResult,
  ForbiddenResult,
} from '@/utils/action-result';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';

export interface CustomerProfileData {
  profile: Awaited<ReturnType<typeof getProfile>>;
}

export type GetCustomerProfileDataResult =
  | SuccessResult<CustomerProfileData>
  | UnexpectedResult
  | UnauthorizedResult
  | ForbiddenResult;

/**
 * Customer profile page — fetches the profile for the authenticated user.
 * Gated by the page-level permission (`pages.customer.profile`) so that any
 * user who can view the route can also load their profile data. Saving is a
 * separate gate (`PROFILE_UPDATE`).
 */
export async function getCustomerProfileData(): Promise<GetCustomerProfileDataResult> {
  const perm = await requirePermission(PERMISSIONS.PAGES_CUSTOMER_PROFILE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }
  try {
    const profile = await getProfile();
    return {
      type: ActionResult.SUCCESS,
      data: { profile },
      message: 'Profile loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? `getCustomerProfileData: ${error.message}`
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Validated profile form input — passed in from the action layer after Zod parsing.
 */
export interface SaveProfileInput {
  fullName: string;
  email: string;
  phoneNumber: string;
}

export type SaveProfileResult =
  SuccessResult<null> | UnauthorizedResult | ForbiddenResult | UnexpectedResult;

/**
 * Save the current user's profile. Requires `PROFILE_UPDATE` permission.
 *
 * Assumes the user has one (signup + admin-create-user both create profiles
 * atomically). If the profile is somehow missing, returns UNEXPECTED — surfaces
 * the bug instead of silently creating a phantom profile.
 */
export async function saveProfile(
  input: SaveProfileInput
): Promise<SaveProfileResult> {
  try {
    const perm = await requirePermission(PERMISSIONS.PROFILE_UPDATE);
    if (perm.type !== ActionResult.SUCCESS) {
      return perm;
    }

    const profile = await getProfile();
    if (!profile) {
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'Profile not found. Please contact support.',
      };
    }

    // Keep User.name in sync with Profile.fullName — the navbar reads
    // user.name from the auth session, not Profile.fullName. Without this
    // update the header stays stale until the user logs out and back in.
    const session = await getCurrentSession();
    const userId = session?.user?.id;

    await prisma.$transaction(async (tx) => {
      await tx.profile.update({
        where: { uuid: profile.uuid },
        data: {
          fullName: input.fullName,
          email: input.email,
          phoneNumber: input.phoneNumber,
        },
      });

      if (userId) {
        await tx.user.update({
          where: { id: userId },
          data: { name: input.fullName },
        });
      }
    });

    return {
      type: ActionResult.SUCCESS,
      data: null,
      message: 'Profile updated successfully',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? `saveProfile: ${error.message}`
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Create a profile row for a newly-provisioned user (admin-create or signup
 * fallback). Thin wrapper over `data/profile.createProfile` — the action
 * layer should not reach into `data/` directly.
 */
export async function createProfileForNewUser(input: {
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
}): Promise<void> {
  await createProfile(input.userId, {
    fullName: input.fullName,
    email: input.email,
    phoneNumber: input.phoneNumber,
    profileStatus: 'ACTIVE',
  });
}
