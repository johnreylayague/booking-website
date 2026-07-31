"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  LayoutDashboardIcon,
  CalendarIcon,
  ListOrderedIcon,
  ChevronLeftIcon,
  LogOutIcon,
  SettingsIcon,
  ShieldIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { logout } from "@/lib/actions/auth-actions";
import { UserIcon } from "lucide-react";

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
  /**
   * Server-computed list of admin pages with display labels.
   * Used to render labels from the database (Page table).
   */
  pages?: Array<{ pathPattern: string; displayName: string }>;
  /**
   * Display name of the currently logged-in user. Shown in the sidebar footer.
   */
  userName?: string;
  /**
   * Email of the currently logged-in user. Shown as muted secondary text.
   */
  userEmail?: string;
}

export function AdminSidebar({ visibleHrefs, pages, userName, userEmail }: AdminSidebarProps) {
  const pathname = usePathname();

  const entries = (visibleHrefs ?? Object.keys(NAV_ITEMS))
    .map((href) => {
      const dbPage = pages?.find((p) => p.pathPattern === href);
      const item = NAV_ITEMS[href];
      if (!dbPage && !item) return null;
      return { href, label: dbPage?.displayName ?? item!.label, icon: item?.icon ?? LayoutDashboardIcon };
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

      <div className="mt-auto pt-4 border-t space-y-1">
        {(userName || userEmail) && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-muted/40">
            <UserIcon className="size-4 mt-0.5 text-muted-foreground" />
            <div className="min-w-0 flex-1 leading-tight">
              {userName && (
                <div className="text-sm font-medium truncate">{userName}</div>
              )}
              {userEmail && (
                <div className="text-xs text-muted-foreground truncate">
                  {userEmail}
                </div>
              )}
            </div>
          </div>
        )}
        <Link
          href="/"
          className="inline-flex items-center justify-start gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-muted w-full text-muted-foreground"
        >
          <ChevronLeftIcon className="size-4" />
          Back to Site
        </Link>
        <LogoutButton />
      </div>
    </aside>
  );
}

function LogoutButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logout();
      router.replace('/auth/admin/login');
      router.refresh();
    });
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isPending}
      className="inline-flex items-center justify-start gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-muted w-full text-muted-foreground disabled:opacity-50"
    >
      <LogOutIcon className="size-4" />
      {isPending ? 'Signing out…' : 'Logout'}
    </button>
  );
}