'use client';

import { useMemo, useState } from 'react';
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
  CheckboxAssignmentList,
  type AssignmentItem,
} from '@/app/(protected)/admin/rbac/_components/shared/checkbox-assignment-list';
import {
  pageFormSchema,
  pageUpdateSchema,
  type PageFormData,
  type PageUpdateData,
  type PageFormState,
} from '@/app/(protected)/admin/pages/_schemas/page-schema';
import { addPage, updatePage } from '@/actions/page-actions';
import { ActionResult } from '@/utils/action-result';
import { showSuccessToast, showErrorToast } from '@/utils/toast-utils';
import { PAGE_ICONS, getPageIcon } from '@/utils/page-icons';
import type { PageDTO } from '@/types/page';
import type { PermissionOption } from '@/types/rbac';

interface PageFormDialogProps {
  mode: 'add' | 'edit';
  page?: PageDTO;
  /**
   * All permissions, rendered as the selectable Required-permission list.
   */
  permissionsLookup: PermissionOption[];
}

export function PageFormDialog({
  mode,
  page,
  permissionsLookup,
}: PageFormDialogProps) {
  const [open, setOpen] = useState(false);
  const isAdd = mode === 'add';

  // Mirrors the item shape used by the /admin/rbac permissions modal
  // (role-permissions-dialog.tsx) so the two lists look identical.
  //
  // `id` is the permission KEY, not the surrogate id: the form field and the
  // server action already exchange keys, so this avoids any id↔key mapping.
  const permissionItems: AssignmentItem[] = useMemo(
    () =>
      permissionsLookup.map((p) => {
        return {
          id: p.key,
          label: `${p.resource}.${p.action}`,
          secondary: p.key,
          group: p.resource,
        };
      }),
    [permissionsLookup]
  );

  // Single source of truth for icon choices: derives from PAGE_ICONS so
  // adding a new key to lib/utils/page-icons.ts automatically appears
  // in the dropdown.
  const iconOptions = useMemo(() => Object.keys(PAGE_ICONS), []);

  const addForm = useForm<PageFormData>({
    resolver: zodResolver(pageFormSchema) as Resolver<PageFormData>,
    defaultValues: {
      pathPattern: '',
      displayName: '',
      description: '',
      requiredPermission: '',
      routeType: 'UI',
      sortOrder: 0,
      isActive: true,
      icon: '',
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
      routeType: page?.routeType ?? 'UI',
      sortOrder: page?.sortOrder ?? 0,
      isActive: page?.isActive ?? true,
      icon: page?.icon ?? '',
    },
  });

  const onAddSubmit = addForm.handleSubmit(async (data) => {
    try {
      const fd = new FormData();
      fd.set('pathPattern', data.pathPattern);
      fd.set('displayName', data.displayName);
      fd.set('description', data.description ?? '');
      fd.set('requiredPermission', data.requiredPermission ?? '');
      fd.set('routeType', data.routeType);
      fd.set('sortOrder', String(data.sortOrder));
      fd.set('isActive', data.isActive ? 'true' : 'false');
      fd.set('icon', data.icon ?? '');
      const result: PageFormState = await addPage(fd);

      if (result.type === ActionResult.SUCCESS) {
        showSuccessToast('Page saved successfully.');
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
          addForm.setError(key as keyof PageFormData, {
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
    if (!page) return;
    try {
      const fd = new FormData();
      fd.set('displayName', data.displayName);
      fd.set('description', data.description ?? '');
      fd.set('requiredPermission', data.requiredPermission ?? '');
      fd.set('routeType', data.routeType);
      fd.set('sortOrder', String(data.sortOrder));
      fd.set('isActive', data.isActive ? 'true' : 'false');
      fd.set('icon', data.icon ?? '');
      const result: PageFormState = await updatePage(page.id, fd);

      if (result.type === ActionResult.SUCCESS) {
        showSuccessToast('Page saved successfully.');
        setOpen(false);
        editForm.reset();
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
          editForm.setError(key as keyof PageUpdateData, {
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
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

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
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="icon"
              control={addForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Icon</FieldLabel>
                  <Select
                    value={field.value ?? ''}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger id={field.name}>
                      <SelectValue placeholder="(default — LayoutDashboard)">
                        {(value: string) => {
                          if (!value) {
                            return (
                              <span className="text-muted-foreground">
                                (default — LayoutDashboard)
                              </span>
                            );
                          }
                          const Icon = getPageIcon(value);
                          return (
                            <>
                              <Icon
                                className="size-4 text-muted-foreground"
                                aria-hidden="true"
                              />
                              <span>{value}</span>
                            </>
                          );
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {iconOptions.map((key) => {
                        const Icon = getPageIcon(key);
                        return (
                          <SelectItem key={key} value={key}>
                            <Icon
                              className="size-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span>{key}</span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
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
                    placeholder="What is this page for?"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="requiredPermission"
              control={addForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>
                    Required permission
                  </FieldLabel>
                  <CheckboxAssignmentList
                    items={permissionItems}
                    selectionMode="single"
                    selectedIds={field.value ? [field.value] : []}
                    onChange={(next) => field.onChange(next[0] ?? '')}
                    searchPlaceholder="Search permissions…"
                    description="Pick one permission, or leave empty for no gate."
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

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
            <Field orientation="vertical">
              <FieldLabel htmlFor="edit-pathPattern">Path pattern</FieldLabel>
              <Input
                id="edit-pathPattern"
                value={page?.pathPattern ?? ''}
                disabled
              />
              <p className="text-xs text-muted-foreground">
                Path pattern cannot be changed after creation.
              </p>
            </Field>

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
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            <Controller
              name="icon"
              control={editForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Icon</FieldLabel>
                  <Select
                    value={field.value ?? ''}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger id={field.name}>
                      <SelectValue placeholder="(default — LayoutDashboard)">
                        {(value: string) => {
                          if (!value) {
                            return (
                              <span className="text-muted-foreground">
                                (default — LayoutDashboard)
                              </span>
                            );
                          }
                          const Icon = getPageIcon(value);
                          return (
                            <>
                              <Icon
                                className="size-4 text-muted-foreground"
                                aria-hidden="true"
                              />
                              <span>{value}</span>
                            </>
                          );
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {iconOptions.map((key) => {
                        const Icon = getPageIcon(key);
                        return (
                          <SelectItem key={key} value={key}>
                            <Icon
                              className="size-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span>{key}</span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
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

            <Controller
              name="requiredPermission"
              control={editForm.control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>
                    Required permission
                  </FieldLabel>
                  <CheckboxAssignmentList
                    items={permissionItems}
                    selectionMode="single"
                    selectedIds={field.value ? [field.value] : []}
                    onChange={(next) => field.onChange(next[0] ?? '')}
                    searchPlaceholder="Search permissions…"
                    description="Pick one permission, or leave empty for no gate."
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="routeType"
              control={editForm.control}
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
