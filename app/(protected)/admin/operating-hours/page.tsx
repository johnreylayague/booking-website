import { AddOperatingHoursDialog } from './_components/add-operating-hours-dialog';
import { OperatingHoursCard } from './_components/operating-hours-card';
import { getCourts } from '@/lib/queries/court';
import { withErrorHandling } from '@/lib/queries/errors';
import { getOperatingHoursGroupedByCourt } from '@/lib/queries/operating-hours';

export default async function AdminOperatingHoursPage() {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/operating-hours') which checks the Page table row.

  const [groupedResult, courtsResult] = await Promise.all([
    withErrorHandling(getOperatingHoursGroupedByCourt, 'getOperatingHoursGroupedByCourt'),
    withErrorHandling(
      () => getCourts({ page: 1, pageSize: 1000, search: '' }),
      'getCourts'
    ),
  ]);

  const courts = courtsResult.items.map((c) => {
  return ({ uuid: c.uuid, name: c.name });
});

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Manage Operating Hours</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove operating hours for your courts
          </p>
        </div>

        <AddOperatingHoursDialog courts={courts} />
      </div>

      {groupedResult.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-muted-foreground mb-4">No operating hours found</p>
          <AddOperatingHoursDialog courts={courts} triggerLabel="Add first hours" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {groupedResult.map((courtData) => {
  return (
            <OperatingHoursCard
              key={courtData.courtUuid}
              courtData={courtData}
              courts={courts}
            />
          );
})}
        </div>
      )}
    </div>
  );
}
