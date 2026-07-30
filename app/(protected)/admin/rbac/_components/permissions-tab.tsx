import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { PermissionDTO, RbacCapabilities } from '@/lib/dto/rbac';
import { PermissionFormDialog } from './permissions/permission-form-dialog';
import { PermissionsActionsCell } from './permissions/permissions-actions-cell';

interface PermissionsTabProps {
  permissions: PermissionDTO[];
  capabilities: RbacCapabilities;
}

export function PermissionsTab({ permissions, capabilities }: PermissionsTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Permissions</h2>
          <p className="text-sm text-muted-foreground">
            Permissions are referenced as <code className="font-mono">resource.action</code> and
            can be assigned to roles. Reserved keys cannot be edited.
          </p>
        </div>
        {capabilities.canCreate && <PermissionFormDialog mode="add" />}
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Resource</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Key</TableHead>
              <TableHead className="text-right">Roles</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {permissions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  No permissions yet.
                </TableCell>
              </TableRow>
            ) : (
              permissions.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.resource}</TableCell>
                  <TableCell>{p.action}</TableCell>
                  <TableCell className="font-mono text-xs">{p.key}</TableCell>
                  <TableCell className="text-right">{p.roleCount}</TableCell>
                  <TableCell className="text-right">
                    <PermissionsActionsCell permission={p} capabilities={capabilities} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}