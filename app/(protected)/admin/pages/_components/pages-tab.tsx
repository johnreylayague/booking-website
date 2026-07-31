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
import { PageFormDialog } from './page-form-dialog';
import { PageActionsCell } from './page-actions-cell';

interface PagesTabProps {
  pages: PageDTO[];
  capabilities: PageRbacCapabilities;
}

export function PagesTab({ pages, capabilities }: PagesTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">All pages</h2>
          <p className="text-sm text-muted-foreground">
            One row per route. The gate looks up the current URL here and
            applies the listed permission and user-kind checks.
          </p>
        </div>
        {capabilities.canCreate && <PageFormDialog mode="add" />}
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Path</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Permission</TableHead>
              <TableHead>Kind</TableHead>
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
                    {p.requiredPermission ? (
                      <Badge variant="outline" className="font-mono">
                        {p.requiredPermission}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {p.requiredUserKind ? (
                      <Badge variant="secondary">{p.requiredUserKind}</Badge>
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
                    <PageActionsCell page={p} capabilities={capabilities} />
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
