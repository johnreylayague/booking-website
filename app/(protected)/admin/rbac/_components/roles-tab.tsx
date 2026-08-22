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
  PermissionOption,
  RbacCapabilities,
  RoleListDTO,
} from '@/types/rbac';
import { RoleFormDialog } from './roles/role-form-dialog';
import { RoleActionsCell } from './roles/role-actions-cell';
import { RbacTabSearch } from './shared/rbac-tab-search';
import { DataTablePagination } from '@/app/(protected)/admin/_components/pagination/data-table-pagination';

interface RolesTabProps {
  roles: RoleListDTO[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  search: string;
  permissionsLookup: PermissionOption[];
  capabilities: RbacCapabilities;
}

export function RolesTab({
  roles,
  page,
  pageSize,
  total,
  totalPages,
  search,
  permissionsLookup,
  capabilities,
}: RolesTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Roles</h2>
          <p className="text-sm text-muted-foreground">
            Roles bundle permissions. Users get them directly, or via a group.
          </p>
        </div>
        {capabilities.canCreate && <RoleFormDialog mode="add" />}
      </div>

      <RbacTabSearch placeholder="Search roles…" ariaLabel="Search roles" />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Permissions</TableHead>
              <TableHead className="text-right">Users</TableHead>
              <TableHead className="text-right">Groups</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roles.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  {search ? `No roles match "${search}"` : 'No roles yet.'}
                </TableCell>
              </TableRow>
            ) : (
              roles.map((r) => {
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {r.slug}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {r.description ?? '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.permissionCount}
                    </TableCell>
                    <TableCell className="text-right">{r.userCount}</TableCell>
                    <TableCell className="text-right">{r.groupCount}</TableCell>
                    <TableCell className="text-right">
                      <RoleActionsCell
                        role={r}
                        permissionsLookup={permissionsLookup}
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
