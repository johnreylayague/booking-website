import { SportTypesTableSkeleton } from './_components/sport-types-table-skeleton';

export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Sport Types</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove sport types from your system
          </p>
        </div>
      </div>
      <SportTypesTableSkeleton />
    </div>
  );
}
