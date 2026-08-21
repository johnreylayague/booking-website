'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { AlertCircleIcon, RefreshCwIcon } from 'lucide-react';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ROUTES } from '@/constants/routes-paths';

export default function AdminError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    // Always log — even permission errors indicate unexpected state.
    console.error('[Error]', error);
  }, [error]);

  // Session expired — show "Sign in again" (no retry; re-fetching will fail the
  // same way since the session is gone).
  if (error.name === 'SessionExpiredError') {
    return (
      <div className="container py-8">
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Session expired</AlertTitle>
          <AlertDescription>
            Your session has expired. Please sign in again to continue.
          </AlertDescription>
        </Alert>
        <div className="mt-6">
          <Link
            href={ROUTES.AUTH_ADMIN_LOGIN}
            className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Sign in again
          </Link>
        </div>
      </div>
    );
  }

  // Access denied — shows "Go home" link (no retry; permission won't change).
  if (error.name === 'ForbiddenPageError') {
    return (
      <div className="container py-8">
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Access denied</AlertTitle>
          <AlertDescription>
            You don&apos;t have permission to view this page.
          </AlertDescription>
        </Alert>
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
          >
            Go home
          </Link>
        </div>
      </div>
    );
  }

  // Any other error — likely transient. Show "Try Again" and, in dev mode,
  // the stack trace so engineers can diagnose it.
  return (
    <div className="container py-8">
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>Something went wrong</AlertTitle>
        <AlertDescription>
          We encountered an unexpected error while loading this page.
        </AlertDescription>
      </Alert>
      <div className="mt-6">
        <Button onClick={unstable_retry}>
          <RefreshCwIcon />
          Try Again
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
