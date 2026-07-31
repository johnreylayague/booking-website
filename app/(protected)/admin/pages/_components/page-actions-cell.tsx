'use client';

import { deletePage } from '@/lib/actions/rbac/page-actions';
import { ConfirmDeleteDialog } from '@/app/(protected)/admin/rbac/_components/shared/confirm-delete-dialog';
import { PageFormDialog } from './page-form-dialog';
import type { PageDTO, PageRbacCapabilities } from '@/lib/dto/page';
import type { GroupLookupDTO } from '@/lib/queries/groups';

interface PageActionsCellProps {
  page: PageDTO;
  capabilities: PageRbacCapabilities;
  groups: GroupLookupDTO[];
}

export function PageActionsCell({ page, capabilities, groups }: PageActionsCellProps) {
  return (
    <div className="flex justify-end gap-2">
      {capabilities.canUpdate && (
        <PageFormDialog mode="edit" page={page} groups={groups} />
      )}
      {capabilities.canDelete && (
        <ConfirmDeleteDialog
          entity="page"
          label={page.pathPattern}
          onConfirm={() => deletePage(page.id)}
        />
      )}
    </div>
  );
}
