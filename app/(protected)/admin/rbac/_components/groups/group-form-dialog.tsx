'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PlusIcon, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import {
  groupFormSchema,
  groupEditSchema,
  type GroupFormData,
  type GroupEditData,
  type RbacFormState,
} from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import { addGroup, updateGroup } from '@/actions/group-actions';
import { showSuccessToast, showErrorToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import type { GroupListDTO } from '@/types/rbac';

interface GroupFormDialogProps {
  mode: 'add' | 'edit';
  group?: GroupListDTO;
}

export function GroupFormDialog({ mode, group }: GroupFormDialogProps) {
  const [open, setOpen] = useState(false);
  const isAdd = mode === 'add';

  const addForm = useForm<GroupFormData>({
    resolver: zodResolver(groupFormSchema),
    defaultValues: { slug: '', name: '', description: '' },
  });

  const editForm = useForm<GroupEditData>({
    resolver: zodResolver(groupEditSchema),
    defaultValues: {
      name: group?.name ?? '',
      description: group?.description ?? '',
    },
  });

  const onAddSubmit = addForm.handleSubmit(async (data) => {
    try {
      const fd = new FormData();
      fd.set('slug', data.slug);
      fd.set('name', data.name);
      fd.set('description', data.description ?? '');
      const result: RbacFormState = await addGroup(fd);

      if (result.type === ActionResult.SUCCESS) {
        showSuccessToast(result.message ?? 'Group saved successfully.');
        setOpen(false);
        addForm.reset();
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
          addForm.setError(key as keyof GroupFormData, {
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
    } catch (error) {
      showErrorToast(
        (error as Error)?.message ?? 'Action failed. Please try again.'
      );
    }
  });

  const onEditSubmit = editForm.handleSubmit(async (data) => {
    if (!group) return;
    try {
      const fd = new FormData();
      fd.set('name', data.name);
      fd.set('description', data.description ?? '');
      const result: RbacFormState = await updateGroup(group.id, fd);

      if (result.type === ActionResult.SUCCESS) {
        showSuccessToast(result.message ?? 'Group saved successfully.');
        setOpen(false);
        editForm.reset({
          name: data.name,
          description: data.description ?? '',
        });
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
          editForm.setError(key as keyof GroupEditData, {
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
        if (next && isAdd) addForm.reset();
      }}
    >
      <DialogTrigger
        render={
          isAdd ? (
            <Button>
              <PlusIcon className="size-4 mr-2" />
              Add Group
            </Button>
          ) : (
            <Button variant="ghost" size="icon-sm" type="button">
              <span className="sr-only">Edit group</span>
              <PencilIcon />
            </Button>
          )
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isAdd ? 'Add Group' : 'Edit Group'}</DialogTitle>
        </DialogHeader>

        {isAdd ? (
          <form onSubmit={onAddSubmit} className="space-y-4">
            <Controller
              name="slug"
              control={addForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Slug</FieldLabel>
                  <Input
                    {...field}
                    id={field.name}
                    placeholder="custom-group"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            <Controller
              name="name"
              control={addForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Name</FieldLabel>
                  <Input
                    {...field}
                    id={field.name}
                    placeholder="Custom Group"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            <Controller
              name="description"
              control={addForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Description</FieldLabel>
                  <Textarea
                    {...field}
                    value={field.value ?? ''}
                    id={field.name}
                    placeholder="What is this group for?"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={addForm.formState.isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={addForm.formState.isSubmitting}>
                {addForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Adding…
                  </>
                ) : (
                  'Add Group'
                )}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={onEditSubmit} className="space-y-4">
            <div className="text-xs text-muted-foreground">
              Slug: <code className="font-mono">{group?.slug}</code> (immutable)
            </div>
            <Controller
              name="name"
              control={editForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Name</FieldLabel>
                  <Input
                    {...field}
                    id={field.name}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            <Controller
              name="description"
              control={editForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Description</FieldLabel>
                  <Textarea
                    {...field}
                    value={field.value ?? ''}
                    id={field.name}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={editForm.formState.isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting}>
                {editForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  'Save Changes'
                )}
              </Button>
            </div>
          </form>
        )}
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
