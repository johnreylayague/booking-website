'use client';

import { useRouter } from 'next/navigation';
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

interface UnexpectedErrorViewProps {
  message: string;
}

export function UnexpectedErrorView({ message }: UnexpectedErrorViewProps) {
  const router = useRouter();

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
            <EmptyTitle className="text-base">Something went wrong</EmptyTitle>
            <EmptyDescription>{message}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="default"
              size="sm"
              className="w-full"
              onClick={() => router.refresh()}
            >
              <RefreshCwIcon className="size-4" />
              Try again
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  );
}
