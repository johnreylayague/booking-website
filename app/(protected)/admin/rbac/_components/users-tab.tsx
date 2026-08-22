import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import type {
  GroupOption,
  RbacCapabilities,
  RoleOption,
  UserAssignmentsDTO,
} from '@/types/rbac';
import { UserAccessDialog } from './users/user-access-dialog';
import { AddUserDialog } from './users/add-user-dialog';
import { RbacTabSearch } from './shared/rbac-tab-search';
import { DataTablePagination } from '@/app/(protected)/admin/_components/pagination/data-table-pagination';

interface UsersTabProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  search: string;
  users: UserAssignmentsDTO[];
  groupsLookup: GroupOption[];
  rolesLookup: RoleOption[];
  capabilities: RbacCapabilities;
}

export function UsersTab({
  page,
  pageSize,
  total,
  totalPages,
  search,
  users,
  groupsLookup,
  rolesLookup,
  capabilities,
}: UsersTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Users</h2>
          <p className="text-sm text-muted-foreground">
            Each user inherits roles from their groups. Direct roles are
            exceptional overrides.
          </p>
        </div>
        {capabilities.canCreate && (
          <AddUserDialog
            groupsLookup={groupsLookup}
            rolesLookup={rolesLookup}
          />
        )}
      </div>

      <RbacTabSearch
        placeholder="Search by email or name…"
        ariaLabel="Search users"
      />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="text-right">Groups</TableHead>
              <TableHead className="text-right">Direct Roles</TableHead>
              <TableHead className="text-right">Inherited Roles</TableHead>
              <TableHead className="text-right">Effective Perms</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  {search ? `No users match "${search}"` : 'No users yet.'}
                </TableCell>
              </TableRow>
            ) : (
              users.map((u) => {
                return (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.email}</TableCell>
                    <TableCell>{u.name}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline">{u.directGroupIds.length}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline">{u.directRoleIds.length}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="secondary">
                        {u.inheritedRoleIds.length}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {u.effectivePermissionCount}
                    </TableCell>
                    <TableCell className="text-right">
                      {capabilities.canUpdate ? (
                        <UserAccessDialog
                          user={u}
                          groupsLookup={groupsLookup}
                          rolesLookup={rolesLookup}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <DataTablePagination
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}
