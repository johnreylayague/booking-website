import {
  parseRbacTab,
  DEFAULT_RBAC_TAB,
} from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import { RbacTabs } from './_components/rbac-tabs';
import { RolesTab } from './_components/roles-tab';
import { PermissionsTab } from './_components/permissions-tab';
import { GroupsTab } from './_components/groups-tab';
import { UsersTab } from './_components/users-tab';
import { getAdminRbacPageData } from '@/services/admin-rbac-service';
import { ActionResult } from '@/utils/action-result';
import { LOGIN_ROUTES } from '@/constants/routes';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';

// Login route for the admin prefix — typed lookup of the existing constant.
// Resolves to `/auth/admin/login` (constants/routes.ts:19). Kept inline to avoid
// importing PROTECTED_PREFIXES just for this one access.
const ADMIN_LOGIN_HREF = LOGIN_ROUTES['/admin'];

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

  const params = await searchParams;
  const tab = parseRbacTab(params.tab);
  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    1,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const result = await getAdminRbacPageData({ tab, page, pageSize, search });
  if (result.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={ADMIN_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }

  const {
    capabilities,
    tabData,
    permissionsLookup,
    rolesLookup,
    groupsLookup,
    usersLookup,
  } = result.data;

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

      {tab === 'roles' && tabData.roles && (
        <RolesTab
          roles={tabData.roles.items}
          page={page}
          pageSize={pageSize}
          total={tabData.roles.total}
          totalPages={tabData.roles.totalPages}
          search={search}
          permissionsLookup={permissionsLookup}
          capabilities={capabilities}
        />
      )}

      {tab === 'permissions' && tabData.permissions && (
        <PermissionsTab
          permissions={tabData.permissions.items}
          page={page}
          pageSize={pageSize}
          total={tabData.permissions.total}
          totalPages={tabData.permissions.totalPages}
          search={search}
          capabilities={capabilities}
        />
      )}

      {tab === 'groups' && tabData.groups && (
        <GroupsTab
          groups={tabData.groups.items}
          page={page}
          pageSize={pageSize}
          total={tabData.groups.total}
          totalPages={tabData.groups.totalPages}
          search={search}
          rolesLookup={rolesLookup}
          usersLookup={usersLookup}
          capabilities={capabilities}
        />
      )}

      {tab === 'users' && tabData.users && (
        <UsersTab
          page={tabData.users.page}
          pageSize={tabData.users.pageSize}
          total={tabData.users.total}
          totalPages={tabData.users.totalPages}
          search={search}
          users={tabData.users.items}
          groupsLookup={groupsLookup}
          rolesLookup={rolesLookup}
          capabilities={capabilities}
        />
      )}
    </div>
  );
}

export { DEFAULT_RBAC_TAB };
