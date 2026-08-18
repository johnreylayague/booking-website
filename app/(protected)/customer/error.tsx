'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangleIcon, RefreshCwIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

export default function CustomerError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error('[Error]', error);
  }, [error]);

  return (
    <div className="container py-8">
      <div className="mx-auto max-w-md">
        <Empty className="border-destructive/30">
          <EmptyHeader>
            <EmptyMedia variant="icon" className="bg-destructive/10 text-destructive">
              <AlertTriangleIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base">
              We couldn&apos;t load your dashboard
            </EmptyTitle>
            <EmptyDescription>
              Something went wrong on our end. Try again, or browse courts while we get things back on track.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <div className="flex w-full flex-col gap-2 sm:flex-row">
              <Button
                variant="default"
                size="sm"
                onClick={unstable_retry}
                className="flex-1"
              >
                <RefreshCwIcon className="size-4" />
                Try again
              </Button>
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link href="/">Browse courts</Link>}
                className="flex-1"
              >
                Go to courts
              </Button>
            </div>
          </EmptyContent>
        </Empty>

        {process.env.NODE_ENV === 'development' && (
          <div className="mt-6 rounded-md border bg-muted/30 p-3 text-xs">
            <p className="font-medium text-muted-foreground">Developer details</p>
            <p className="mt-2 font-mono text-destructive">
              {error.name}: {error.message}
            </p>
            {error.digest && (
              <p className="mt-1 text-muted-foreground">digest: {error.digest}</p>
            )}
            {error.stack && (
              <pre className="mt-2 max-h-48 overflow-auto rounded border bg-background p-2 font-mono text-[0.7rem] text-muted-foreground">
                {error.stack}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
