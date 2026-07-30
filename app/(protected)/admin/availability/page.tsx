// app/(protected)/admin/availability/page.tsx
import { requirePermission } from '@/lib/auth/actions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import { AvailabilityClient } from './_components/availability-client';

export default async function AdminAvailabilityPage() {
  await requirePermission(PERMISSIONS.PAGES_AVAILABILITY);
  return <AvailabilityClient />;
}