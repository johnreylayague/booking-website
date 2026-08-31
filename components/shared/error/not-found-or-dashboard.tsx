import Link from 'next/link';
import { MapIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { AUTH_DASHBOARDS } from '@/constants/auth-dashboards';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { hasPermission } from '@/utils/permissions';

interface NotFoundOrDashboardProps {
  pathname: string;
  userPerms: string[];
}

/**
 * Shown when `requirePageAccess` returns `NO_MATCHING_PAGE` — the URL has no
 * matching active Page row. Rather than blindly 404, we send the signed-in user
 * to whichever role dashboard they actually have access to.
 */
export function NotFoundOrDashboard({
  pathname,
  userPerms,
}: NotFoundOrDashboardProps) {
  let dashboard: string | null = null;

  if (hasPermission(userPerms, AUTH_PERMISSIONS.ADMIN_ACCESS)) {
    dashboard = AUTH_DASHBOARDS.ADMIN;
  } else if (hasPermission(userPerms, AUTH_PERMISSIONS.STAFF_ACCESS)) {
    dashboard = AUTH_DASHBOARDS.STAFF;
  } else if (hasPermission(userPerms, AUTH_PERMISSIONS.CASHIER_ACCESS)) {
    dashboard = AUTH_DASHBOARDS.CASHIER;
  } else if (hasPermission(userPerms, AUTH_PERMISSIONS.CUSTOMER_ACCESS)) {
    dashboard = AUTH_DASHBOARDS.CUSTOMER;
  }

  return (
    <div className="container py-8">
      <div className="mx-auto max-w-md">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MapIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base">Page not found</EmptyTitle>
            <EmptyDescription>
              We couldn&apos;t find an active page at{' '}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                {pathname}
              </code>
              .
            </EmptyDescription>
          </EmptyHeader>
          {dashboard && (
            <EmptyContent>
              <Button
                variant="default"
                size="sm"
                className="w-full"
                nativeButton={false}
                render={<Link href={dashboard}>Go to your dashboard</Link>}
              >
                <MapIcon className="size-4" />
                Go to your dashboard
              </Button>
            </EmptyContent>
          )}
        </Empty>
      </div>
    </div>
  );
}
