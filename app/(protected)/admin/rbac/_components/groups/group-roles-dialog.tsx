'use client';

import { ShieldIcon } from 'lucide-react';
import { setGroupRoles } from '@/actions/group-actions';
import type { GroupListDTO, RoleOption } from '@/types/rbac';
import type { AssignmentItem } from '../shared/checkbox-assignment-list';
import { AssignmentDialog } from '../shared/assignment-dialog';

interface GroupRolesDialogProps {
  group: GroupListDTO;
  selectedRoleIds: number[];
  rolesLookup: RoleOption[];
}

export function GroupRolesDialog({
  group,
  selectedRoleIds,
  rolesLookup,
}: GroupRolesDialogProps) {
  const items: AssignmentItem[] = rolesLookup.map((r) => {
    return {
      id: r.id,
      label: r.name,
      secondary: r.slug,
    };
  });

  return (
    <AssignmentDialog
      title={`Roles for ${group.name}`}
      selectedIds={selectedRoleIds}
      items={items}
      searchPlaceholder="Search roles…"
      description="Roles granted to this group apply to every member. System groups must keep at least one role that grants admin+rbac management."
      trigger={
        <button
          type="button"
          aria-label={`Manage roles for ${group.name}`}
          className="inline-flex items-center justify-center rounded-md p-2 hover:bg-muted"
          title="Manage roles"
        >
          <ShieldIcon className="size-4" />
        </button>
      }
      onSave={async (selectedIds) => {
        const fd = new FormData();
        fd.set('groupId', String(group.id));
        for (const id of selectedIds) fd.append('roleIds', String(id));
        return await setGroupRoles(fd);
      }}
    />
  );
}
