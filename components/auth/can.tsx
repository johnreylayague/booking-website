'use client';

import { usePermissions } from '@/lib/auth/context';
import type { PermissionString } from '@/lib/auth/permissions-seed';

interface CanProps {
  permission: PermissionString;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Conditional rendering based on permission (synchronous, from context).
 * NOTE: UI hiding only — always enforce permissions server-side.
 *
 * @example
 * <Can permission={PERMISSIONS.USERS_DELETE} fallback={<DisabledButton />}>
 *   <DeleteButton />
 * </Can>
 */
export function Can({ permission, children, fallback = null }: CanProps) {
  const { hasPermission } = usePermissions();

  if (hasPermission(permission)) {
    return <>{children}</>;
  }

  return <>{fallback}</>;
}
