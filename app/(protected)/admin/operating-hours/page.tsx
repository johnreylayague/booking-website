import { OperatingHoursSearch } from './_components/operating-hours-search';
import { OperatingHoursGrid } from './_components/operating-hours-grid';
import { getAdminOperatingHoursPageData } from '@/services/admin-operating-hours-service';
import { ActionResult } from '@/utils/action-result';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';

interface PageProps {
  searchParams: Promise<{ search?: string }>;
}

export default async function AdminOperatingHoursPage({
  searchParams,
}: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/operating-hours') which checks the Page table row.

  const params = await searchParams;
  const search = (params.search ?? '').trim().toLowerCase();

  const result = await getAdminOperatingHoursPageData(search);
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }
  const { grouped, filtered } = result.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Manage Operating Hours</h1>
          <p className="text-muted-foreground">
            Edit operating hours for your courts
          </p>
        </div>
        <OperatingHoursSearch />
      </div>

      <OperatingHoursGrid
        grouped={grouped}
        filtered={filtered}
        searchValue={params.search ?? ''}
      />
    </div>
  );
}
