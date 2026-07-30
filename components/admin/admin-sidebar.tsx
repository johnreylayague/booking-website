"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboardIcon,
  CalendarIcon,
  ListOrderedIcon,
  ChevronLeftIcon,
  SettingsIcon,
  ShieldIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

/**
 * Client-side map of admin nav hrefs to display info.
 * The server layout filters which hrefs the user can access and passes
 * only that subset; the client resolves label + icon locally so we
 * don't pass React components (functions) across the server boundary.
 */
const NAV_ITEMS: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  "/admin": { label: "Dashboard", icon: LayoutDashboardIcon },
  "/admin/courts": { label: "Manage Courts", icon: SettingsIcon },
  "/admin/availability": { label: "Availability", icon: CalendarIcon },
  "/admin/bookings": { label: "Bookings", icon: ListOrderedIcon },
  "/admin/rbac": { label: "RBAC", icon: ShieldIcon },
};

interface AdminSidebarProps {
  /**
   * Server-computed list of admin hrefs the user can access.
   * If omitted, all known admin pages are shown (fallback for non-permission-aware contexts).
   */
  visibleHrefs?: string[];
}

export function AdminSidebar({ visibleHrefs }: AdminSidebarProps) {
  const pathname = usePathname();

  const entries = (visibleHrefs ?? Object.keys(NAV_ITEMS))
    .map((href) => {
      const item = NAV_ITEMS[href];
      if (!item) return null;
      return { href, label: item.label, icon: item.icon };
    })
    .filter((e): e is NonNullable<typeof e> => e !== null);

  return (
    <aside className="w-64 border-r bg-card min-h-screen p-4 flex flex-col">
      <div className="flex items-center gap-2 mb-8">
        <span className="text-xl font-semibold">CourtAccess</span>
        <Badge variant="secondary">Admin</Badge>
      </div>

      <nav className="flex flex-col gap-1 flex-1">
        {entries.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(href);

          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "inline-flex items-center justify-start gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-muted",
                isActive ? "bg-primary/10 text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pt-4 border-t">
        <Link
          href="/"
          className="inline-flex items-center justify-start gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-muted w-full text-muted-foreground"
        >
          <ChevronLeftIcon className="size-4" />
          Back to Site
        </Link>
      </div>
    </aside>
  );
}