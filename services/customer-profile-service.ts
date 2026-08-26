import 'server-only';
import { createProfile, getProfile, updateProfile } from '@/data/profile';
import { setupCustomerProfile } from '@/data/auth';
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
  SuccessResult<CustomerProfileData> | UnexpectedResult;

/**
 * Customer profile page — fetches the profile for the authenticated user.
 */
export async function getCustomerProfileData(): Promise<GetCustomerProfileDataResult> {
  const perm = await requirePermission(PERMISSIONS.PROFILE_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'Unauthorized.',
    };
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

    await updateProfile(profile.uuid, input);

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

/**
 * Atomic signup-side setup: create profile + assign user to `customers` group,
 * inside one Prisma transaction. Re-exported from the service layer so the
 * signup action does not reach into `data/auth`.
 */
export const setupCustomerProfileForSignup = setupCustomerProfile;
