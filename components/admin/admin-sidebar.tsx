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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const navItems = [
  {
    label: "Dashboard",
    href: "/admin",
    icon: LayoutDashboardIcon,
  },
  {
    label: "Manage Courts",
    href: "/admin/courts",
    icon: SettingsIcon,
  },
  {
    label: "Availability",
    href: "/admin/availability",
    icon: CalendarIcon,
  },
  {
    label: "Bookings",
    href: "/admin/bookings",
    icon: ListOrderedIcon,
  },
  {
    label: "RBAC",
    href: "/admin/rbac",
    icon: ShieldIcon,
  },
];

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 border-r bg-card min-h-screen p-4 flex flex-col">
      <div className="flex items-center gap-2 mb-8">
        <span className="text-xl font-semibold">CourtAccess</span>
        <Badge variant="secondary">Admin</Badge>
      </div>

      <nav className="flex flex-col gap-1 flex-1">
        {navItems.map((item) => {
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex items-center justify-start gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-muted",
                isActive ? "bg-primary/10 text-primary" : "text-muted-foreground"
              )}
            >
              <item.icon className="size-4" />
              {item.label}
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
