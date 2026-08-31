import { DownloadIcon } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

// "<a download>" link styled to match the Refresh button. Pure HTML —
// no fetch round-trip, the route streams the .xlsx directly. The Button
// wrapper here is base-ui (not Radix), which doesn't support `asChild`,
// so the link gets `buttonVariants()` applied directly to keep the
// visual contract.
export function ExportButton({ from, to }: { from: string; to: string }) {
  const href = `/cashier/revenue/export?from=${from}&to=${to}`;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <a
            href={href}
            download
            aria-label="Export revenue to Excel"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <DownloadIcon className="size-3.5 mr-1" />
            Export Excel
          </a>
        }
      />
      <TooltipContent>
        <p>Download all matching rows as .xlsx</p>
      </TooltipContent>
    </Tooltip>
  );
}
