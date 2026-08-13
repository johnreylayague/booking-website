import { OperatingHoursCardsSkeleton } from './_components/operating-hours-cards-skeleton';

export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Operating Hours</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove operating hours for your courts
          </p>
        </div>
      </div>
      <OperatingHoursCardsSkeleton />
    </div>
  );
}
