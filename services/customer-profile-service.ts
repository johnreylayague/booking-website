import 'server-only';
import { getProfile } from '@/data/profile';
import { ActionResult } from '@/lib/utils/action-result';

export interface CustomerProfileData {
  profile: Awaited<ReturnType<typeof getProfile>>;
}

export type GetCustomerProfileDataResult =
  | { type: typeof ActionResult.SUCCESS; data: CustomerProfileData; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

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
      message: `getCustomerProfileData: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
