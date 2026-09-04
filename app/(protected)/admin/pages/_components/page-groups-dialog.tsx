'use client';

import { LayersIcon } from 'lucide-react';
import { assignPageToGroups } from '@/actions/page-actions';
import type { PageDTO } from '@/types/page';
import type { GroupOption } from '@/types/rbac';
import type { AssignmentItem } from '@/app/(protected)/admin/rbac/_components/shared/checkbox-assignment-list';
import { AssignmentDialog } from '@/app/(protected)/admin/rbac/_components/shared/assignment-dialog';

interface PageGroupsDialogProps {
  page: PageDTO;
  /**
   * All available groups for the assignment list.
   */
  groupsLookup: GroupOption[];
}

export function PageGroupsDialog({
  page,
  groupsLookup,
}: PageGroupsDialogProps) {
  const items: AssignmentItem[] = groupsLookup.map((g) => ({
    id: g.id,
    label: g.name,
    secondary: g.slug,
  }));

  return (
    <AssignmentDialog
      title={`Groups for ${page.displayName}`}
      selectedIds={page.groupIds}
      items={items}
      searchPlaceholder="Search groups…"
      description="Toggle which groups this page belongs to. Controls sidebar visibility."
      trigger={
        <button
          type="button"
          aria-label={`Manage groups for ${page.displayName}`}
          className="inline-flex items-center justify-center rounded-md p-2 hover:bg-muted"
          title="Manage groups"
        >
          <LayersIcon className="size-4" />
        </button>
      }
      onSave={async (selectedIds) => {
        return await assignPageToGroups(
          page.id,
          selectedIds.map((id) => Number(id))
        );
      }}
    />
  );
}
