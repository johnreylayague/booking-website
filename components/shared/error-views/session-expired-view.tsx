import Link from 'next/link';
import { AlertTriangleIcon, LogInIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

interface SessionExpiredViewProps {
  loginHref: string;
}

export function SessionExpiredView({ loginHref }: SessionExpiredViewProps) {
  return (
    <div className="container py-8">
      <div className="mx-auto max-w-md">
        <Empty className="border-destructive/30">
          <EmptyHeader>
            <EmptyMedia
              variant="icon"
              className="bg-destructive/10 text-destructive"
            >
              <AlertTriangleIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base">Session expired</EmptyTitle>
            <EmptyDescription>
              Your session has ended. Sign in again to continue.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="default"
              size="sm"
              className="w-full"
              nativeButton={false}
              render={<Link href={loginHref}>Sign in again</Link>}
            >
              <LogInIcon className="size-4" />
              Sign in again
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  );
}
