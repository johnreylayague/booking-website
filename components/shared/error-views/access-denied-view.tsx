import Link from 'next/link';
import { ShieldOffIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

export function AccessDeniedView() {
  return (
    <div className="container py-8">
      <div className="mx-auto max-w-md">
        <Empty className="border-destructive/30">
          <EmptyHeader>
            <EmptyMedia
              variant="icon"
              className="bg-destructive/10 text-destructive"
            >
              <ShieldOffIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base">Access denied</EmptyTitle>
            <EmptyDescription>
              You don&apos;t have permission to view this page.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              nativeButton={false}
              render={<Link href="/">Go home</Link>}
            >
              <ShieldOffIcon className="size-4" />
              Go home
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  );
}
