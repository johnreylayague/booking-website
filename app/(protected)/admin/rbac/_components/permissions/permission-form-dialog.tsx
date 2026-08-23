'use client';

import { useEffect, useState, useTransition } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PlusIcon, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import {
  permissionFormSchema,
  type PermissionFormData,
  type RbacFormState,
} from '@/lib/schemas/rbac-schema';
import { addPermission, updatePermission } from '@/actions/permission-actions';
import { showSuccessToast, showErrorToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import type { PermissionDTO } from '@/types/rbac';

interface PermissionFormDialogProps {
  mode: 'add' | 'edit';
  permission?: PermissionDTO;
}

export function PermissionFormDialog({
  mode,
  permission,
}: PermissionFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [formState.isSubmitting, startTransition] = useTransition();

  const initialKey =
    mode === 'edit' && permission ? permission.key : 'example.view';

  const form = useForm<PermissionFormData>({
    resolver: zodResolver(permissionFormSchema),
    defaultValues:
      mode === 'edit' && permission
        ? {
            resource: permission.resource,
            action: permission.action,
            key: permission.key,
          }
        : { resource: 'example', action: 'view', key: initialKey },
  });

  const { control, handleSubmit, setError, reset, setValue } = form;

  // Live key preview — user sees the derived key as they type.
  const watchedResource = useWatch({ control, name: 'resource' });
  const watchedAction = useWatch({ control, name: 'action' });
  const derivedKey = `${watchedResource ?? ''}.${watchedAction ?? ''}`;

  // Keep react-hook-form's `key` value in sync with the derived preview so
  // submission sends the correct key (the hidden input's DOM value is not
  // picked up by react-hook-form — it uses internal state).
  useEffect(() => {
    setValue('key', derivedKey, { shouldValidate: true, shouldDirty: true });
  }, [derivedKey, setValue]);

  const onSubmit = handleSubmit((data: PermissionFormData) => {
    try {
      startTransition(async () => {
        const fd = new FormData();
        fd.set('resource', data.resource);
        fd.set('action', data.action);
        fd.set('key', data.key);

        const result: RbacFormState =
          mode === 'edit' && permission
            ? await updatePermission(permission.id, fd)
            : await addPermission(fd);

        if (result.type === ActionResult.SUCCESS) {
          showSuccessToast(result.message ?? 'Permission saved successfully.');
          setOpen(false);
          reset();
          return;
        }
        if (result.type === ActionResult.VALIDATION) {
          let applied = false;
          for (const [key, messages] of Object.entries(result.errors ?? {})) {
            if (!messages?.length) continue;
            if (key === 'form') {
              showErrorToast(messages.join(' '));
              continue;
            }
            setError(key as keyof PermissionFormData, {
              type: 'server',
              message: messages.join(' '),
            });
            applied = true;
          }
          if (!applied && !result.errors?.form) showErrorToast(result.message);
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
        showErrorToast(
          (result as { message?: string }).message ??
            'An unexpected error occurred. Please try again.'
        );
      });
    } catch (error) {
      showErrorToast(
        (error as Error)?.message ?? 'Action failed. Please try again.'
      );
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && mode === 'add') reset();
      }}
    >
      <DialogTrigger
        render={
          mode === 'add' ? (
            <Button>
              <PlusIcon className="size-4 mr-2" />
              Add Permission
            </Button>
          ) : (
            <Button variant="ghost" size="icon-sm" type="button">
              <span className="sr-only">Edit permission</span>
              <PencilIcon />
            </Button>
          )
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {mode === 'add' ? 'Add Permission' : 'Edit Permission'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <Controller
            name="resource"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Resource</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  placeholder="example"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="action"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Action</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  placeholder="view | create | update | delete | *"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Field orientation="vertical">
            <FieldLabel>Derived Key (read-only)</FieldLabel>
            <Input value={derivedKey} readOnly aria-readonly />
            <input type="hidden" name="key" value={derivedKey} />
          </Field>

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={formState.isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving…
                </>
              ) : mode === 'add' ? (
                'Add Permission'
              ) : (
                'Save Changes'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PencilIcon() {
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
      <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
      <path d="m15 5 4 4" />
    </svg>
  );
}
