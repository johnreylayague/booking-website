'use client';

import { UsersIcon } from 'lucide-react';
import { setGroupMembers } from '@/actions/group-actions';
import type { GroupListDTO, UserLookupDTO } from '@/types/rbac';
import type { AssignmentItem } from '../shared/checkbox-assignment-list';
import { AssignmentDialog } from '../shared/assignment-dialog';

interface GroupUsersDialogProps {
  group: GroupListDTO;
  selectedUserIds: string[];
  usersLookup: UserLookupDTO[];
}

export function GroupUsersDialog({
  group,
  selectedUserIds,
  usersLookup,
}: GroupUsersDialogProps) {
  const items: AssignmentItem[] = usersLookup.map((u) => {
    return {
      id: u.id,
      label: u.name,
      secondary: u.email,
    };
  });

  return (
    <AssignmentDialog
      title={`Members of ${group.name}`}
      selectedIds={selectedUserIds}
      items={items}
      searchPlaceholder="Search by name or email…"
      description="Toggle which users belong to this group. Other group memberships are preserved."
      trigger={
        <button
          type="button"
          aria-label={`Manage members for ${group.name}`}
          className="inline-flex items-center justify-center rounded-md p-2 hover:bg-muted"
          title="Manage members"
        >
          <UsersIcon className="size-4" />
        </button>
      }
      onSave={async (selectedIds) => {
        const fd = new FormData();
        fd.set('groupId', String(group.id));
        for (const id of selectedIds) fd.append('userIds', String(id));
        return await setGroupMembers(fd);
      }}
    />
  );
}
