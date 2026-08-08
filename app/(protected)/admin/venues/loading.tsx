import { VenuesTableSkeleton } from './_components/venues-table-skeleton';

export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Venues</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove venues from your system
          </p>
        </div>
      </div>
      <VenuesTableSkeleton />
    </div>
  );
}
