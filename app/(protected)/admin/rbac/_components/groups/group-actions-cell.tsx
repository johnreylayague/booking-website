'use client';

import { useEffect, useState } from 'react';
import { deleteGroup } from '@/lib/actions/rbac/group-actions';
import { fetchGroupDetailAction } from '@/lib/actions/rbac/rbac-read';
import type { GroupListDTO, RbacCapabilities, RoleOption, UserLookupDTO } from '@/lib/dto/rbac';
import { ConfirmDeleteDialog } from '../shared/confirm-delete-dialog';
import { GroupFormDialog } from './group-form-dialog';
import { GroupRolesDialog } from './group-roles-dialog';
import { GroupUsersDialog } from './group-users-dialog';

interface GroupActionsCellProps {
  group: GroupListDTO;
  rolesLookup: RoleOption[];
  usersLookup: UserLookupDTO[];
  capabilities: RbacCapabilities;
}

interface GroupAccess {
  roleIds: number[];
  userIds: string[];
}

export function GroupActionsCell({
  group,
  rolesLookup,
  usersLookup,
  capabilities,
}: GroupActionsCellProps) {
  const [access, setAccess] = useState<GroupAccess | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchGroupDetailAction(group.id).then((detail) => {
      if (cancelled) return;
      setAccess({
        roleIds: detail?.roleIds ?? [],
        userIds: detail?.userIds ?? [],
      });
    });
    return () => {
      cancelled = true;
    };
  }, [group.id]);

  return (
    <div className="flex justify-end gap-2">
      {capabilities.canUpdate && <GroupFormDialog mode="edit" group={group} />}
      {capabilities.canUpdate && access !== null && (
        <>
          <GroupRolesDialog
            group={group}
            selectedRoleIds={access.roleIds}
            rolesLookup={rolesLookup}
          />
          <GroupUsersDialog
            group={group}
            selectedUserIds={access.userIds}
            usersLookup={usersLookup}
          />
        </>
      )}
      {capabilities.canDelete && (
        <ConfirmDeleteDialog
          entity="group"
          label={group.name}
          onConfirm={() => deleteGroup(group.id)}
        />
      )}
    </div>
  );
}