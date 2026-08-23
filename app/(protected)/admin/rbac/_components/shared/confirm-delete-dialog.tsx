'use client';

import { useState, useTransition } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { showErrorToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import type { RbacFormState } from '@/lib/schemas/rbac-schema';

interface ConfirmDeleteDialogProps {
  /**
   * The label of the record (e.g. role name) — used in the confirmation copy.
   */
  label: string;
  /**
   * Short entity type (e.g. "role", "permission", "group").
   */
  entity: string;
  /**
   * The async delete handler. Should NOT show a toast on success — this
   * component does it for you.
   */
  onConfirm: () => Promise<RbacFormState>;
  /**
   * Trigger variant. Defaults to an icon-only ghost button.
   */
  triggerVariant?: 'icon' | 'text';
  /**
   * Called after a successful delete (e.g. close parent menus).
   */
  onDeleted?: () => void;
}

/**
 * Reusable confirmation dialog for destructive operations.
 * Replaces the direct-on-click delete pattern from courts.
 */
export function ConfirmDeleteDialog({
  label,
  entity,
  onConfirm,
  triggerVariant = 'icon',
  onDeleted,
}: ConfirmDeleteDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleConfirm = () => {
    try {
      startTransition(async () => {
        const result = await onConfirm();
        if (result.type === ActionResult.SUCCESS) {
          setOpen(false);
          onDeleted?.();
          return;
        }
        if (result.type === ActionResult.VALIDATION) {
          showErrorToast(
            result.errors?.form?.join(' ') ?? `Failed to delete ${entity}.`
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
          showErrorToast(result.message ?? `Failed to delete ${entity}.`);
          return;
        }
        showErrorToast(
          (result as { message?: string }).message ??
            `Failed to delete ${entity}.`
        );
      });
    } catch (error) {
      showErrorToast(
        (error as Error)?.message ?? 'Action failed. Please try again.'
      );
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          triggerVariant === 'icon' ? (
            <Button variant="ghost" size="icon-sm" type="button">
              <span className="sr-only">Delete {entity}</span>
              <TrashIcon />
            </Button>
          ) : (
            <Button variant="ghost" type="button">
              Delete
            </Button>
          )
        }
      />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {entity}?</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently delete <strong>{label}</strong>. This action
            cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={isPending}
            onClick={(e) => {
              e.preventDefault();
              handleConfirm();
            }}
          >
            {isPending ? 'Deleting…' : 'Delete'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Inline icon import kept here to avoid an extra shared file just for this.
function TrashIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}
