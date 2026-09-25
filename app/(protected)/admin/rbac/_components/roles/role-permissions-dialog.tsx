'use client';

import { KeyRoundIcon } from 'lucide-react';

import { setRolePermissions } from '@/actions/role-actions';
import type { PermissionOption, RoleListDTO } from '@/types/rbac';
import type { AssignmentItem } from '../shared/checkbox-assignment-list';
import { AssignmentDialog } from '../shared/assignment-dialog';

interface RolePermissionsDialogProps {
  role: RoleListDTO;
  selectedPermissionIds: number[];
  permissionsLookup: PermissionOption[];
  onPermissionsUpdated: () => Promise<void>;
}

export function RolePermissionsDialog({
  role,
  selectedPermissionIds,
  permissionsLookup,
  onPermissionsUpdated,
}: RolePermissionsDialogProps) {
  const items: AssignmentItem[] = permissionsLookup.map((p) => {
    return {
      id: p.id,
      label: `${p.resource}.${p.action}`,
      secondary: p.key,
      group: p.resource,
    };
  });

  return (
    <AssignmentDialog
      title={`Permissions for ${role.name}`}
      selectedIds={selectedPermissionIds}
      items={items}
      searchPlaceholder="Search permissions…"
      description="Toggle the permissions this role grants. Reserved system keys cannot be removed from system roles."
      onPermissionsUpdated={onPermissionsUpdated}
      trigger={
        <button
          type="button"
          aria-label={`Manage permissions for ${role.name}`}
          className="inline-flex items-center justify-center rounded-md p-2 hover:bg-muted"
        >
          <KeyRoundIcon className="size-4" />
        </button>
      }
      onSave={async (selectedIds) => {
        const fd = new FormData();
        fd.set('roleId', String(role.id));
        for (const id of selectedIds) fd.append('permissionIds', String(id));
        return await setRolePermissions(fd);
      }}
    />
  );
}
