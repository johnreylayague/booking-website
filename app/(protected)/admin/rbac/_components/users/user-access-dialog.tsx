'use client';

import { useEffect, useState, useTransition } from 'react';
import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { setUserGroups, setUserRoles } from '@/actions/user-rbac-actions';
import { fetchUserDirectAccessAction } from '@/actions/rbac-read';
import { showSuccessToast, showErrorToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import type { GroupOption, RoleOption, UserAssignmentsDTO } from '@/types/rbac';
import {
  CheckboxAssignmentList,
  type AssignmentItem,
} from '../shared/checkbox-assignment-list';

interface UserAccessDialogProps {
  user: UserAssignmentsDTO;
  groupsLookup: GroupOption[];
  rolesLookup: RoleOption[];
}

interface UserDirectAccess {
  groupIds: number[];
  roleIds: number[];
}

/**
 * Single dialog exposing both Groups and Direct Roles for a user.
 * Saving issues two server actions sequentially; each commits independently
 * and validates its own lockout invariant.
 */
export function UserAccessDialog({
  user,
  groupsLookup,
  rolesLookup,
}: UserAccessDialogProps) {
  const [open, setOpen] = useState(false);
  const [access, setAccess] = useState<UserDirectAccess | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetchUserDirectAccessAction(user.id).then((result) => {
      if (cancelled) return;
      setAccess({
        groupIds: result?.groupIds ?? [],
        roleIds: result?.roleIds ?? [],
      });
    });
    return () => {
      cancelled = true;
    };
  }, [open, user.id]);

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

  const handleSave = () => {
    if (!access) return;
    const groups = access.groupIds;
    const roles = access.roleIds;
    try {
      startTransition(async () => {
        const fdG = new FormData();
        fdG.set('userId', user.id);
        for (const id of groups) fdG.append('groupIds', String(id));
        const groupResult = await setUserGroups(fdG);
        if (groupResult.type === ActionResult.VALIDATION) {
          showErrorToast(
            groupResult.errors?.form?.join(' ') ?? 'Failed to update groups.'
          );
          return;
        }
        if (groupResult.type === ActionResult.UNAUTHORIZED) {
          showErrorToast(groupResult.message);
          return;
        }
        if (groupResult.type === ActionResult.FORBIDDEN) {
          showErrorToast(groupResult.message);
          return;
        }
        if (groupResult.type === ActionResult.UNEXPECTED) {
          showErrorToast(
            groupResult.message ??
              'An unexpected error occurred. Please try again.'
          );
          return;
        }

        const fdR = new FormData();
        fdR.set('userId', user.id);
        for (const id of roles) fdR.append('roleIds', String(id));
        const roleResult = await setUserRoles(fdR);
        if (roleResult.type === ActionResult.VALIDATION) {
          showErrorToast(
            roleResult.errors?.form?.join(' ') ?? 'Failed to update roles.'
          );
          return;
        }
        if (roleResult.type === ActionResult.UNAUTHORIZED) {
          showErrorToast(roleResult.message);
          return;
        }
        if (roleResult.type === ActionResult.FORBIDDEN) {
          showErrorToast(roleResult.message);
          return;
        }
        if (roleResult.type === ActionResult.UNEXPECTED) {
          showErrorToast(
            roleResult.message ??
              'An unexpected error occurred. Please try again.'
          );
          return;
        }

        showSuccessToast('Access updated successfully');
        setOpen(false);
      });
    } catch (error) {
      showErrorToast(
        (error as Error)?.message ?? 'Action failed. Please try again.'
      );
    }
  };

  const loaded = access !== null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            Manage Access
          </Button>
        }
      />
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Access for {user.name || user.email}</DialogTitle>
        </DialogHeader>

        <div className="text-xs text-muted-foreground">
          {user.email}
          {user.inheritedRoleIds.length > 0 && (
            <>
              {' · '}inherits {user.inheritedRoleIds.length} role
              {user.inheritedRoleIds.length === 1 ? '' : 's'} through groups
            </>
          )}
        </div>

        {!loaded ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground text-sm">
            Loading…
          </div>
        ) : (
          <Tabs defaultValue="groups">
            <TabsList>
              <TabsTrigger value="groups">
                Groups ({access.groupIds.length})
              </TabsTrigger>
              <TabsTrigger value="roles">
                Direct Roles ({access.roleIds.length})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="groups">
              <CheckboxAssignmentList
                items={groupItems}
                selectedIds={access.groupIds}
                onChange={(next) =>
                  setAccess({
                    ...access,
                    groupIds: next.filter(
                      (id): id is number => typeof id === 'number'
                    ),
                  })
                }
                searchPlaceholder="Search groups…"
                description="Add or remove the user from groups. Other group memberships are preserved."
              />
            </TabsContent>
            <TabsContent value="roles">
              <CheckboxAssignmentList
                items={roleItems}
                selectedIds={access.roleIds}
                onChange={(next) =>
                  setAccess({
                    ...access,
                    roleIds: next.filter(
                      (id): id is number => typeof id === 'number'
                    ),
                  })
                }
                searchPlaceholder="Search roles…"
                description="Direct role assignments bypass groups. Use sparingly."
              />
            </TabsContent>
          </Tabs>
        )}

        <div className="flex justify-end gap-2 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isPending || !loaded}
          >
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
