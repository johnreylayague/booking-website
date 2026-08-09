import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function OperatingHoursCardsSkeleton() {
  // Render 6 skeleton cards to match the responsive grid
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => {
  return (
        <Card key={i}>
          <CardHeader className="pb-3">
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent className="space-y-2">
            {Array.from({ length: 7 }).map((__, j) => {
  return (
              <div
                key={j}
                className="grid grid-cols-[6rem_1fr_auto] items-center gap-2"
              >
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-8" />
              </div>
            );
})}
          </CardContent>
        </Card>
      );
})}
    </div>
  );
}
