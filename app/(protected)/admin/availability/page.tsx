// app/(protected)/admin/availability/page.tsx
// Page access is gated by the parent layout (app/(protected)/layout.tsx)
// via requirePageAccess('/admin/availability') which checks the Page table row.
import { AvailabilityClient } from './_components/availability-client';

export default async function AdminAvailabilityPage() {
  return <AvailabilityClient />;
}