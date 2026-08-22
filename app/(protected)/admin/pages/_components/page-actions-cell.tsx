'use client';

import { deletePage } from '@/actions/page-actions';
import { ConfirmDeleteDialog } from '@/app/(protected)/admin/rbac/_components/shared/confirm-delete-dialog';
import { PageFormDialog } from './page-form-dialog';
import type { PageDTO, PageRbacCapabilities } from '@/types/page';
import type { PermissionOption } from '@/types/rbac';

interface PageActionsCellProps {
  page: PageDTO;
  /**
   * All permissions, for the selectable list in the Edit dialog.
   */
  permissionsLookup: PermissionOption[];
  capabilities: PageRbacCapabilities;
}

export function PageActionsCell({
  page,
  permissionsLookup,
  capabilities,
}: PageActionsCellProps) {
  return (
    <div className="flex justify-end gap-2">
      {capabilities.canUpdate && (
        <PageFormDialog
          mode="edit"
          page={page}
          permissionsLookup={permissionsLookup}
        />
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
