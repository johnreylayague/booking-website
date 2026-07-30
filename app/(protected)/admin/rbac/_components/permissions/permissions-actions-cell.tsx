'use client';

import { deletePermission } from '@/lib/actions/rbac/permission-actions';
import type { PermissionDTO, RbacCapabilities } from '@/lib/dto/rbac';
import { ConfirmDeleteDialog } from '../shared/confirm-delete-dialog';
import { PermissionFormDialog } from './permission-form-dialog';

interface PermissionsActionsCellProps {
  permission: PermissionDTO;
  capabilities: RbacCapabilities;
}

export function PermissionsActionsCell({
  permission,
  capabilities,
}: PermissionsActionsCellProps) {
  return (
    <div className="flex justify-end gap-2">
      {capabilities.canUpdate && (
        <PermissionFormDialog mode="edit" permission={permission} />
      )}
      {capabilities.canDelete && (
        <ConfirmDeleteDialog
          entity="permission"
          label={permission.key}
          onConfirm={() => deletePermission(permission.id)}
        />
      )}
    </div>
  );
}