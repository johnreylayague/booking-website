'use client';

import { useState, useTransition } from 'react';
import { useForm, Controller, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PlusIcon, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import {
  pageFormSchema,
  pageUpdateSchema,
  type PageFormData,
  type PageUpdateData,
  type PageFormState,
} from '@/lib/schemas/page-schema';
import { addPage, updatePage } from '@/lib/actions/rbac/page-actions';
import { showSuccessToast, showErrorToast } from '@/lib/utils/toast-utils';
import type { PageDTO } from '@/lib/dto/page';
import type { GroupLookupDTO } from '@/lib/queries/groups';

interface PageFormDialogProps {
  mode: 'add' | 'edit';
  page?: PageDTO;
  groups: GroupLookupDTO[];
}

export function PageFormDialog({ mode, page, groups }: PageFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const isAdd = mode === 'add';

  const addForm = useForm<PageFormData>({
    resolver: zodResolver(pageFormSchema) as Resolver<PageFormData>,
    defaultValues: {
      pathPattern: '',
      displayName: '',
      description: '',
      requiredPermission: '',
      requiredGroupId: '',
      routeType: 'UI',
      sortOrder: 0,
      isActive: true,
    },
  });

  const editForm = useForm<PageUpdateData>({
    resolver: zodResolver(pageUpdateSchema) as Resolver<PageUpdateData>,
    defaultValues: {
      displayName: page?.displayName ?? '',
      description: page?.description ?? '',
      // Form input is the permission key (natural string the admin
      // recognizes). The server action translates it to the surrogate id.
      requiredPermission: page?.requiredPermissionKey ?? '',
      requiredGroupId: page?.requiredGroupId ?? '',
      routeType: page?.routeType ?? 'UI',
      sortOrder: page?.sortOrder ?? 0,
      isActive: page?.isActive ?? true,
    },
  });

  const handleResult = (
    result: PageFormState,
    setError: (k: string, v: { type: string; message: string }) => void,
    resetFn: () => void
  ) => {
    if (result?.success) {
      showSuccessToast(result.message);
      setOpen(false);
      resetFn();
      return;
    }
    if (result && !result.success) {
      let applied = false;
      for (const [key, messages] of Object.entries(result.errors ?? {})) {
        if (!messages?.length) continue;
        if (key === 'form') {
          showErrorToast(messages.join(' '));
          continue;
        }
        setError(key, { type: 'server', message: messages.join(' ') });
        applied = true;
      }
      if (!applied && !result.errors?.form) showErrorToast('Unexpected error.');
    } else {
      showErrorToast('Unexpected response.');
    }
  };

  const onAddSubmit = addForm.handleSubmit((data) => {
    startTransition(async () => {
      const fd = new FormData();
      fd.set('pathPattern', data.pathPattern);
      fd.set('displayName', data.displayName);
      fd.set('description', data.description ?? '');
      fd.set('requiredPermission', data.requiredPermission ?? '');
      fd.set('requiredGroupId', data.requiredGroupId ?? '');
      fd.set('routeType', data.routeType);
      fd.set('sortOrder', String(data.sortOrder));
      fd.set('isActive', data.isActive ? 'true' : 'false');
      const result = await addPage(fd);
      handleResult(result, addForm.setError as never, () => addForm.reset());
    });
  });

  const onEditSubmit = editForm.handleSubmit((data) => {
    if (!page) return;
    startTransition(async () => {
      const fd = new FormData();
      fd.set('displayName', data.displayName);
      fd.set('description', data.description ?? '');
      fd.set('requiredPermission', data.requiredPermission ?? '');
      fd.set('requiredGroupId', data.requiredGroupId ?? '');
      fd.set('routeType', data.routeType);
      fd.set('sortOrder', String(data.sortOrder));
      fd.set('isActive', data.isActive ? 'true' : 'false');
      const result = await updatePage(page.id, fd);
      handleResult(result, editForm.setError as never, () => {});
    });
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
              Add Page
            </Button>
          ) : (
            <Button variant="ghost" size="sm" type="button">
              Edit
            </Button>
          )
        }
      />
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isAdd ? 'Add Page' : 'Edit Page'}</DialogTitle>
        </DialogHeader>

        {isAdd ? (
          <form onSubmit={onAddSubmit} className="space-y-4">
            <Controller
              name="pathPattern"
              control={addForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Path pattern</FieldLabel>
                  <Input
                    {...field}
                    id={field.name}
                    placeholder="/admin/example or /api/users/*"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <Controller
                name="displayName"
                control={addForm.control}
                render={({ field, fieldState }) => (
                  <Field orientation="vertical" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>Display name</FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      placeholder="Example"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />

              <Controller
                name="sortOrder"
                control={addForm.control}
                render={({ field, fieldState }) => (
                  <Field orientation="vertical" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>Sort order</FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      type="number"
                      value={field.value ?? 0}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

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
                    placeholder="What is this page for?"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <Controller
                name="requiredPermission"
                control={addForm.control}
                render={({ field, fieldState }) => (
                  <Field orientation="vertical" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>Required permission</FieldLabel>
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      id={field.name}
                      placeholder="e.g. pages.courts"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />

              <Controller
                name="requiredGroupId"
                control={addForm.control}
                render={({ field, fieldState }) => (
                  <Field orientation="vertical" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>Required group</FieldLabel>
                    <Select
                      value={field.value ?? ''}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger id={field.name}>
                        <SelectValue placeholder="No group restriction" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">No group restriction</SelectItem>
                        {groups.map((g) => (
                          <SelectItem key={g.id} value={g.id}>
                            {g.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

            <Controller
              name="routeType"
              control={addForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Route type</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id={field.name}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UI">UI</SelectItem>
                      <SelectItem value="API">API</SelectItem>
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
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
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" />
                    Adding…
                  </>
                ) : (
                  'Add Page'
                )}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={onEditSubmit} className="space-y-4">
            <div className="text-xs text-muted-foreground">
              Path: <code className="font-mono">{page?.pathPattern}</code> (immutable)
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Controller
                name="displayName"
                control={editForm.control}
                render={({ field, fieldState }) => (
                  <Field orientation="vertical" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>Display name</FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
              <Controller
                name="sortOrder"
                control={editForm.control}
                render={({ field, fieldState }) => (
                  <Field orientation="vertical" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>Sort order</FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      type="number"
                      value={field.value ?? 0}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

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
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <Controller
                name="requiredPermission"
                control={editForm.control}
                render={({ field, fieldState }) => (
                  <Field orientation="vertical" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>Required permission</FieldLabel>
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      id={field.name}
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
              <Controller
                name="requiredGroupId"
                control={editForm.control}
                render={({ field, fieldState }) => (
                  <Field orientation="vertical" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>Required group</FieldLabel>
                    <Select
                      value={field.value ?? ''}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger id={field.name}>
                        <SelectValue placeholder="No group restriction" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">No group restriction</SelectItem>
                        {groups.map((g) => (
                          <SelectItem key={g.id} value={g.id}>
                            {g.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" />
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
