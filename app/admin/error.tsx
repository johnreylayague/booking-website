'use client';

import { useEffect } from 'react';
import { AlertCircleIcon, RefreshCwIcon } from 'lucide-react';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export default function AdminError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error('[Admin Error]', error);
  }, [error]);

  return (
    <div className="flex-1 p-8">
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>Error Loading Data</AlertTitle>
        <AlertDescription>
          Failed to load admin data. Please try again.
        </AlertDescription>
      </Alert>
      <div className="mt-6">
        <Button onClick={unstable_retry}>
          <RefreshCwIcon />
          Retry
        </Button>
      </div>
      {process.env.NODE_ENV === 'development' && (
        <Card className="mt-8 w-full">
          <CardContent className="pt-4">
            <Badge variant="secondary" className="mb-2">
              Development
            </Badge>
            <p className="mb-2 font-mono text-xs font-semibold text-destructive">
              {error.name}: {error.message}
            </p>
            {error.stack && (
              <pre className="max-w-full overflow-auto text-xs text-muted-foreground">
                {error.stack}
              </pre>
            )}
            {error.digest && (
              <p className="mt-2 text-xs text-muted-foreground">
                digest: {error.digest}
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
