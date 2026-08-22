import 'server-only';
import { getProfile } from '@/data/profile';
import { ActionResult } from '@/utils/action-result';
import type { SuccessResult, UnexpectedResult } from '@/utils/action-result';

export interface CustomerProfileData {
  profile: Awaited<ReturnType<typeof getProfile>>;
}

export type GetCustomerProfileDataResult =
  SuccessResult<CustomerProfileData> | UnexpectedResult;

/**
 * Customer profile page — fetches the profile for the authenticated user.
 */
export async function getCustomerProfileData(): Promise<GetCustomerProfileDataResult> {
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
