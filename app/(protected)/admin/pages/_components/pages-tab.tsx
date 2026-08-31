import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import type { PageDTO, PageRbacCapabilities } from '@/types/page';
import type { PermissionOption } from '@/types/rbac';
import { getPageIcon } from '@/utils/page-icons';
import { PageFormDialog } from './page-form-dialog';
import { PageActionsCell } from './page-actions-cell';
import { PagesSearch } from './pages-search';
import { AdminPaginationClient } from '@/app/(protected)/admin/_components/admin-pagination-client';

interface PagesTabProps {
  pages: PageDTO[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  search: string;
  /**
   * All permissions, for the selectable list in the Add/Edit dialog.
   */
  permissionsLookup: PermissionOption[];
  capabilities: PageRbacCapabilities;
}

export function PagesTab({
  pages,
  page,
  pageSize,
  total,
  totalPages,
  search,
  permissionsLookup,
  capabilities,
}: PagesTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">All pages</h2>
          <p className="text-sm text-muted-foreground">
            One row per route. The gate looks up the current URL here and
            applies the listed permission check.
          </p>
        </div>
        {capabilities.canCreate && (
          <PageFormDialog mode="add" permissionsLookup={permissionsLookup} />
        )}
      </div>

      <div className="flex justify-end">
        <PagesSearch defaultValue={search} />
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Path</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Icon</TableHead>
              <TableHead>Permission</TableHead>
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
                  {search
                    ? `No pages found for "${search}"`
                    : 'No pages found.'}
                </TableCell>
              </TableRow>
            ) : (
              pages.map((p) => {
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">
                      {p.pathPattern}
                    </TableCell>
                    <TableCell className="font-medium">
                      {p.displayName}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const Icon = getPageIcon(p.icon);
                        return (
                          <div className="flex items-center gap-2">
                            <Icon className="size-4 text-muted-foreground" />
                            <span className="font-mono text-xs text-muted-foreground">
                              {p.icon ?? 'default'}
                            </span>
                          </div>
                        );
                      })()}
                    </TableCell>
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
                      <Badge
                        variant={p.routeType === 'API' ? 'default' : 'outline'}
                      >
                        {p.routeType}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">{p.sortOrder}</TableCell>
                    <TableCell className="text-right">
                      {p.isActive ? '✓' : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <PageActionsCell
                        page={p}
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

      <AdminPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}
