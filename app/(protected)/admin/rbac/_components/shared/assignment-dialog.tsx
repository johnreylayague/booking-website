'use client';

import { useState, useTransition } from 'react';
import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { showSuccessToast, showErrorToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import type { RbacFormState } from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import {
  CheckboxAssignmentList,
  type AssignmentItem,
} from './checkbox-assignment-list';
interface AssignmentDialogProps {
  trigger: React.ReactElement;
  title: string;
  /**
   * The currently-selected IDs (will be re-loaded on every open).
   */
  selectedIds: (number | string)[];
  items: AssignmentItem[];
  searchPlaceholder?: string;
  description?: string;
  /**
   * Save handler — receives the deduped array of selected IDs.
   * Returns a RbacFormState for success/error handling.
   */
  onSave: (selectedIds: (number | string)[]) => Promise<RbacFormState>;
  onPermissionsUpdated?: () => Promise<void>;
}

/**
 * Generic assignment dialog — wraps CheckboxAssignmentList with save/cancel
 * controls. Used by role-permissions, group-roles, group-users, user-access.
 */
export function AssignmentDialog({
  trigger,
  title,
  selectedIds,
  items,
  searchPlaceholder,
  description,
  onSave,
  onPermissionsUpdated,
}: AssignmentDialogProps) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<(number | string)[]>(selectedIds);
  const [isPending, startTransition] = useTransition();

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) setSelected(selectedIds);
  };

  const handleSave = () => {
    try {
      startTransition(async () => {
        const result = await onSave(selected);
        if (result.type === ActionResult.SUCCESS) {
          showSuccessToast(result.message ?? 'Saved successfully.');
          setOpen(false);
          await onPermissionsUpdated?.();
          return;
        }
        if (result.type === ActionResult.VALIDATION) {
          showErrorToast(
            result.errors?.form?.join(' ') ?? 'Failed to save changes.'
          );
          return;
        }
        if (result.type === ActionResult.UNAUTHORIZED) {
          showErrorToast(result.message);
          return;
        }
        if (result.type === ActionResult.FORBIDDEN) {
          showErrorToast(result.message);
          return;
        }
        if (result.type === ActionResult.UNEXPECTED) {
          showErrorToast(
            result.message ?? 'An unexpected error occurred. Please try again.'
          );
          return;
        }
      });
    } catch (error) {
      showErrorToast(
        (error as Error)?.message ?? 'Action failed. Please try again.'
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <CheckboxAssignmentList
          items={items}
          selectedIds={selected}
          onChange={setSelected}
          searchPlaceholder={searchPlaceholder}
          description={description}
        />

        <div className="flex justify-end gap-2 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Saving…
              </>
            ) : (
              'Save'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
