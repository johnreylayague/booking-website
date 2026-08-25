import { getCustomerProfileData } from '@/services/customer-profile-service';
import { ProfileForm } from './_components/profile-form';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
import { ActionResult } from '@/utils/action-result';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';

export default async function ProfilePage() {
  const result = await getCustomerProfileData();

  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }

  const { profile } = result.data;

  const isActive = profile?.profileStatus === ProfileStatus.ACTIVE;

  return (
    <div className="container py-8">
      <h1 className="font-heading text-2xl font-bold">Profile</h1>

      <div className="mt-8 rounded-lg border bg-card p-6">
        <div className="flex items-center gap-3">
          <h2 className="font-heading text-lg font-semibold">
            Personal Information
          </h2>
          <span
            className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
              isActive
                ? 'bg-green-100 text-green-800'
                : 'bg-red-100 text-red-800'
            }`}
          >
            {isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
        <div className="mt-4">
          <ProfileForm
            initialData={
              profile ? { ...profile, email: profile.email ?? '' } : null
            }
          />
        </div>
      </div>
    </div>
  );
}
