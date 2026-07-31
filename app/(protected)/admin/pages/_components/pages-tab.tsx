import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import type { PageDTO, PageRbacCapabilities } from '@/lib/dto/page';
import type { GroupLookupDTO } from '@/lib/queries/groups';
import { PageFormDialog } from './page-form-dialog';
import { PageActionsCell } from './page-actions-cell';

interface PagesTabProps {
  pages: PageDTO[];
  capabilities: PageRbacCapabilities;
  groups: GroupLookupDTO[];
}

export function PagesTab({ pages, capabilities, groups }: PagesTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">All pages</h2>
          <p className="text-sm text-muted-foreground">
            One row per route. The gate looks up the current URL here and
            applies the listed permission and group checks.
          </p>
        </div>
        {capabilities.canCreate && (
          <PageFormDialog mode="add" groups={groups} />
        )}
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Path</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Permission</TableHead>
              <TableHead>Group</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Order</TableHead>
              <TableHead className="text-right">Active</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pages.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center">
                  No pages yet.
                </TableCell>
              </TableRow>
            ) : (
              pages.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs">
                    {p.pathPattern}
                  </TableCell>
                  <TableCell className="font-medium">{p.displayName}</TableCell>
                  <TableCell>
                    {p.requiredPermissionKey ? (
                      <Badge variant="outline" className="font-mono">
                        {p.requiredPermissionKey}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {p.requiredGroupName ? (
                      <Badge variant="secondary">{p.requiredGroupName}</Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.routeType === 'API' ? 'default' : 'outline'}>
                      {p.routeType}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{p.sortOrder}</TableCell>
                  <TableCell className="text-right">
                    {p.isActive ? '✓' : '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    <PageActionsCell page={p} capabilities={capabilities} groups={groups} />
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
