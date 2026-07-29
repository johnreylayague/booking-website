'use client';

import { createContext, useContext, useMemo } from 'react';
import type { PermissionString } from './permissions-seed';

interface PermissionsContextValue {
  permissions: PermissionString[];
  hasPermission: (permission: PermissionString) => boolean;
}

export const PermissionsContext = createContext<PermissionsContextValue>({
  permissions: [],
  hasPermission: () => false,
});

interface PermissionsProviderProps {
  permissions: PermissionString[];
  children: React.ReactNode;
}

/**
 * Server component sets permissions — client components consume via context.
 * No DB calls from client.
 */
export function PermissionsProvider({ permissions, children }: PermissionsProviderProps) {
  const hasPermission = (permission: PermissionString) => {
    if (permissions.includes(permission)) return true;
    const [resource] = permission.split('.') as [string, string];
    if (permissions.includes(`${resource}.*` as PermissionString)) return true;
    return false;
  };

  const value = useMemo(
    () => ({ permissions, hasPermission }),
    [permissions]
  );

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
}

/**
 * Hook for client components to check permissions synchronously.
 * No async calls — permissions come from context (set by server layout).
 */
export function usePermissions() {
  return useContext(PermissionsContext);
}
