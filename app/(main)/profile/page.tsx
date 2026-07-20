import { getProfile } from '@/lib/queries/profile';
import { ProfileForm } from './_components/profile-form';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export default async function ProfilePage() {
  const profile = await getProfile();

  return (
    <div className="container py-8">
      <h1 className="font-heading text-2xl font-bold">Profile</h1>

      <div className="mt-8">
        <div className="rounded-lg border bg-card p-6">
          <h2 className="font-heading text-lg font-semibold">Personal Information</h2>

          <Table className="mt-4">
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Field</TableHead>
                <TableHead>Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Full Name</TableCell>
                <TableCell>{profile?.fullName || '-'}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Email</TableCell>
                <TableCell>{profile?.email || '-'}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Phone Number</TableCell>
                <TableCell>{profile?.phoneNumber || '-'}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Status</TableCell>
                <TableCell>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                      profile?.profileStatus?.name === 'active'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {profile?.profileStatus?.name === 'active' ? 'Active' : 'Inactive'}
                  </span>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        <div className="mt-6 rounded-lg border bg-card p-6">
          <h2 className="font-heading text-lg font-semibold">Edit Profile</h2>
          <div className="mt-4">
            <ProfileForm initialData={profile} />
          </div>
        </div>
      </div>
    </div>
  );
}
