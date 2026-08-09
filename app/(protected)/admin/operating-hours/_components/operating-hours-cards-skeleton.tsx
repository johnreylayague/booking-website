import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function OperatingHoursCardsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => {
        return (
          <Card key={i}>
            <CardHeader className="pb-3">
              <Skeleton className="h-5 w-32" />
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {Array.from({ length: 7 }).map((_, j) => {
  return (
                  <li
                    key={j}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <div className="flex flex-col gap-1">
                      <Skeleton className="h-3 w-12" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                    <Skeleton className="h-8 w-8 rounded-md" />
                  </li>
                );
})}
              </ul>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
