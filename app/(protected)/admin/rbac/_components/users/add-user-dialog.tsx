'use client';

import { useState, useTransition } from 'react';
import { useForm, Controller, type Resolver } from 'react-hook-form';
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { showSuccessToast, showErrorToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import {
  adminCreateUserSchema,
  type AdminCreateUserData,
  type RbacFormState,
} from '@/lib/schemas/rbac-schema';
import { createUserAsAdmin } from '@/actions/user-rbac-actions';
import {
  CheckboxAssignmentList,
  type AssignmentItem,
} from '../shared/checkbox-assignment-list';
import type { GroupOption, RoleOption } from '@/types/rbac';

interface AddUserDialogProps {
  groupsLookup: GroupOption[];
  rolesLookup: RoleOption[];
}

export function AddUserDialog({
  groupsLookup,
  rolesLookup,
}: AddUserDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [groupIds, setGroupIds] = useState<number[]>([]);
  const [roleIds, setRoleIds] = useState<number[]>([]);

  const form = useForm<AdminCreateUserData>({
    resolver: zodResolver(
      adminCreateUserSchema
    ) as Resolver<AdminCreateUserData>,
    defaultValues: {
      email: '',
      name: '',
      password: '',
      groupIds: [],
      roleIds: [],
    },
  });

  const { control, handleSubmit, setError, reset, formState } = form;

  const onSubmit = handleSubmit((data) => {
    try {
      startTransition(async () => {
        const fd = new FormData();
        fd.set('email', data.email);
        fd.set('name', data.name);
        fd.set('password', data.password);
        for (const id of groupIds) fd.append('groupIds', String(id));
        for (const id of roleIds) fd.append('roleIds', String(id));

        const result: RbacFormState = await createUserAsAdmin(fd);

        if (result.type === ActionResult.SUCCESS) {
          showSuccessToast(result.message ?? 'User created.');
          setOpen(false);
          reset();
          setGroupIds([]);
          setRoleIds([]);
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
            setError(key as keyof AdminCreateUserData, {
              type: 'server',
              message: messages.join(' '),
            });
            applied = true;
          }
          if (!applied && !result.errors?.form) {
            showErrorToast('Unexpected error.');
          }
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
          (result as { message?: string }).message ?? 'Unexpected response.'
        );
      });
    } catch (error) {
      showErrorToast(
        (error as Error)?.message ?? 'Action failed. Please try again.'
      );
    }
  });

  const groupItems: AssignmentItem[] = groupsLookup.map((g) => {
    return {
      id: g.id,
      label: g.name,
      secondary: g.slug,
    };
  });

  const roleItems: AssignmentItem[] = rolesLookup.map((r) => {
    return {
      id: r.id,
      label: r.name,
      secondary: r.slug,
    };
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          reset();
          setGroupIds([]);
          setRoleIds([]);
        }
      }}
    >
      <DialogTrigger
        render={
          <Button>
            <PlusIcon className="size-4 mr-2" />
            Add User
          </Button>
        }
      />
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add New User</DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <Controller
            name="email"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Email</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  type="email"
                  placeholder="user@example.com"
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
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Name</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  placeholder="Full name"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="password"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Initial password</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  type="password"
                  placeholder="At least 8 characters"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
                <p className="text-xs text-muted-foreground">
                  Share this out-of-band — no email is sent.
                </p>
              </Field>
            )}
          />

          <Tabs defaultValue="groups">
            <TabsList>
              <TabsTrigger value="groups">
                Groups ({groupIds.length})
              </TabsTrigger>
              <TabsTrigger value="roles">
                Direct Roles ({roleIds.length})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="groups">
              <CheckboxAssignmentList
                items={groupItems}
                selectedIds={groupIds}
                onChange={(next) =>
                  setGroupIds(
                    next.filter((id): id is number => typeof id === 'number')
                  )
                }
                searchPlaceholder="Search groups…"
                description="Optional. Add the user to one or more groups — they inherit the roles attached to those groups."
              />
            </TabsContent>
            <TabsContent value="roles">
              <CheckboxAssignmentList
                items={roleItems}
                selectedIds={roleIds}
                onChange={(next) =>
                  setRoleIds(
                    next.filter((id): id is number => typeof id === 'number')
                  )
                }
                searchPlaceholder="Search roles…"
                description="Optional. Direct role assignments bypass groups."
              />
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Creating…
                </>
              ) : (
                'Create User'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
