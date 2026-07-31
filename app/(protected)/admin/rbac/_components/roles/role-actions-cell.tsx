'use client';

import { useEffect, useState } from 'react';
import { deleteRole } from '@/lib/actions/rbac/role-actions';
import { fetchRoleDetailAction } from '@/lib/actions/rbac/rbac-read';
import type { PermissionOption, RbacCapabilities, RoleListDTO } from '@/lib/dto/rbac';
import { ConfirmDeleteDialog } from '../shared/confirm-delete-dialog';
import { RoleFormDialog } from './role-form-dialog';
import { RolePermissionsDialog } from './role-permissions-dialog';

interface RoleActionsCellProps {
  role: RoleListDTO;
  /**
   * Lookup of all permissions for the assignments dialog.
   */
  permissionsLookup: PermissionOption[];
  capabilities: RbacCapabilities;
}

/**
 * Client-side actions cell for a role row. Fetches the role's current
 * permission IDs on mount and re-fetches when permissions change so
 * the assignment dialog opens with the latest snapshot.
 *
 * `selectedPermissionIds` is null until the first fetch resolves —
 * the assign-permissions button only renders once we have a snapshot.
 */
export function RoleActionsCell({ role, permissionsLookup, capabilities }: RoleActionsCellProps) {
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<number[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchRoleDetailAction(role.id).then((detail) => {
      if (cancelled) return;
      setSelectedPermissionIds(detail?.permissionIds ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [role.id]);

  return (
    <div className="flex justify-end gap-2">
      {capabilities.canUpdate && (
        <RoleFormDialog mode="edit" role={role} />
      )}
      {capabilities.canUpdate && selectedPermissionIds !== null && (
        <RolePermissionsDialog
          role={role}
          selectedPermissionIds={selectedPermissionIds}
          permissionsLookup={permissionsLookup}
        />
      )}
      {capabilities.canDelete && (
        <ConfirmDeleteDialog
          entity="role"
          label={role.name}
          onConfirm={() => deleteRole(role.id)}
        />
      )}
    </div>
  );
}