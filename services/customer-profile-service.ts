import 'server-only';
import { QueryError } from '@/lib/errors';
import { getProfile } from '@/lib/queries/profile';

export interface CustomerProfileData {
  profile: Awaited<ReturnType<typeof getProfile>>;
}

/**
 * Customer profile page — fetches the profile for the authenticated user.
 */
export async function getCustomerProfileData(): Promise<CustomerProfileData> {
  let profile: Awaited<ReturnType<typeof getProfile>>;
  try {
    profile = await getProfile();
  } catch (error) {
    throw new QueryError(
      `getCustomerProfileData: ${error instanceof Error ? error.message : String(error)}`
    );
  }
  return { profile };
}
