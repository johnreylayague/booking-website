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
  GroupListDTO,
  RbacCapabilities,
  RoleOption,
  UserLookupDTO,
} from '@/types/rbac';
import { GroupFormDialog } from './groups/group-form-dialog';
import { GroupActionsCell } from './groups/group-actions-cell';
import { RbacTabSearch } from './shared/rbac-tab-search';
import { DataTablePagination } from '@/app/(protected)/admin/_components/pagination/data-table-pagination';

interface GroupsTabProps {
  groups: GroupListDTO[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  search: string;
  rolesLookup: RoleOption[];
  usersLookup: UserLookupDTO[];
  capabilities: RbacCapabilities;
}

export function GroupsTab({
  groups,
  page,
  pageSize,
  total,
  totalPages,
  search,
  rolesLookup,
  usersLookup,
  capabilities,
}: GroupsTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Groups</h2>
          <p className="text-sm text-muted-foreground">
            Groups bundle users and assign roles to all of them at once.
          </p>
        </div>
        {capabilities.canCreate && <GroupFormDialog mode="add" />}
      </div>

      <RbacTabSearch placeholder="Search groups…" ariaLabel="Search groups" />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Users</TableHead>
              <TableHead className="text-right">Roles</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  {search ? `No groups match "${search}"` : 'No groups yet.'}
                </TableCell>
              </TableRow>
            ) : (
              groups.map((g) => {
                return (
                  <TableRow key={g.id}>
                    <TableCell className="font-medium">{g.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {g.slug}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {g.description ?? '—'}
                    </TableCell>
                    <TableCell className="text-right">{g.userCount}</TableCell>
                    <TableCell className="text-right">{g.roleCount}</TableCell>
                    <TableCell className="text-right">
                      <GroupActionsCell
                        group={g}
                        rolesLookup={rolesLookup}
                        usersLookup={usersLookup}
                        capabilities={capabilities}
                      />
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
