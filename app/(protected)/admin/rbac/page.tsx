import { requireActionPermission } from '@/actions/auth-actions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import { can } from '@/services/permission-service';
import {
  getGroups,
  getPermissions,
  getRoles,
  getUsersWithAssignments,
  getGroupsLookup,
  getRolesLookup,
  getPermissionsLookup,
  getUsersLookup,
} from '@/lib/queries/rbac';
import { withErrorHandling } from '@/lib/queries/errors';
import { parseRbacTab, DEFAULT_RBAC_TAB } from '@/lib/schemas/rbac-schema';
import { RbacTabs } from './_components/rbac-tabs';
import { RolesTab } from './_components/roles-tab';
import { PermissionsTab } from './_components/permissions-tab';
import { GroupsTab } from './_components/groups-tab';
import { UsersTab } from './_components/users-tab';

interface PageProps {
  searchParams: Promise<{
    tab?: string;
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminRbacPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/rbac') which checks the Page table row.

  // Feature-level gate (RBAC view permission).
  const user = await requireActionPermission(PERMISSIONS.RBAC_VIEW);

  const params = await searchParams;
  const tab = parseRbacTab(params.tab);

  const userId = user.id;
  const [canCreate, canUpdate, canDelete] = await Promise.all([
    can(userId, PERMISSIONS.RBAC_CREATE),
    can(userId, PERMISSIONS.RBAC_UPDATE),
    can(userId, PERMISSIONS.RBAC_DELETE),
  ]);

  const capabilities = { canCreate, canUpdate, canDelete };

  // Always fetch lookup data — needed by every tab's assignment dialogs.
  const [permissionsLookup, rolesLookup, groupsLookup, usersLookup] =
    await Promise.all([
      withErrorHandling(getPermissionsLookup, 'getPermissionsLookup'),
      withErrorHandling(getRolesLookup, 'getRolesLookup'),
      withErrorHandling(getGroupsLookup, 'getGroupsLookup'),
      withErrorHandling(getUsersLookup, 'getUsersLookup'),
    ]);

  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    1,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  // Per-tab fetch (active tab only — other tabs load on switch).
  let rolesProps: Awaited<ReturnType<typeof getRoles>> | null = null;
  let permissionsProps: Awaited<ReturnType<typeof getPermissions>> | null = null;
  let groupsProps: Awaited<ReturnType<typeof getGroups>> | null = null;
  let usersProps: Awaited<ReturnType<typeof getUsersWithAssignments>> | null = null;

  if (tab === 'roles') {
    rolesProps = await withErrorHandling(
      () => getRoles({ page, pageSize, search }),
      'getRoles'
    );
  } else if (tab === 'permissions') {
    permissionsProps = await withErrorHandling(
      () => getPermissions({ page, pageSize, search }),
      'getPermissions'
    );
  } else if (tab === 'groups') {
    groupsProps = await withErrorHandling(
      () => getGroups({ page, pageSize, search }),
      'getGroups'
    );
  } else if (tab === 'users') {
    usersProps = await withErrorHandling(
      () => getUsersWithAssignments({ page, pageSize, search }),
      'getUsersWithAssignments'
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Roles &amp; Permissions</h1>
        <p className="text-muted-foreground">
          Manage roles, permissions, groups, and user assignments. Use care —
          changes here affect what every user can do.
        </p>
      </div>

      <RbacTabs activeTab={tab} />

      {tab === 'roles' && rolesProps && (
        <RolesTab
          roles={rolesProps.items}
          page={page}
          pageSize={pageSize}
          total={rolesProps.total}
          totalPages={rolesProps.totalPages}
          search={search}
          permissionsLookup={permissionsLookup}
          capabilities={capabilities}
        />
      )}

      {tab === 'permissions' && permissionsProps && (
        <PermissionsTab
          permissions={permissionsProps.items}
          page={page}
          pageSize={pageSize}
          total={permissionsProps.total}
          totalPages={permissionsProps.totalPages}
          search={search}
          capabilities={capabilities}
        />
      )}

      {tab === 'groups' && groupsProps && (
        <GroupsTab
          groups={groupsProps.items}
          page={page}
          pageSize={pageSize}
          total={groupsProps.total}
          totalPages={groupsProps.totalPages}
          search={search}
          rolesLookup={rolesLookup}
          usersLookup={usersLookup}
          capabilities={capabilities}
        />
      )}

      {tab === 'users' && usersProps && (
        <UsersTab
          page={usersProps.page}
          pageSize={usersProps.pageSize}
          total={usersProps.total}
          totalPages={usersProps.totalPages}
          search={search}
          users={usersProps.items}
          groupsLookup={groupsLookup}
          rolesLookup={rolesLookup}
          capabilities={capabilities}
        />
      )}

      {/* Hidden marker to keep the no-active-tab fallback covered during dev. */}
      {tab === 'roles' && !rolesProps && null}
    </div>
  );
}

export { DEFAULT_RBAC_TAB };