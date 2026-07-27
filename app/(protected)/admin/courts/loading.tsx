import { CourtsTableSkeleton } from './_components/courts-table-skeleton';

export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Courts</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove courts from your venues
          </p>
        </div>
      </div>
      <CourtsTableSkeleton />
    </div>
  );
}
