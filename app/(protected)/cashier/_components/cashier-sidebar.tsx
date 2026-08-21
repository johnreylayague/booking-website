'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { ChevronLeftIcon, LogOutIcon, UserIcon } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { logout } from '@/actions/auth-actions';
import { getPageIcon } from '@/lib/utils/page-icons';

interface CashierSidebarProps {
  /**
   * Server-computed list of cashier hrefs the user can access.
   * If omitted, no entries are shown (the server layout always passes
   * a permission-filtered list now that getVisiblePagesForUser is strict).
   */
  visibleHrefs?: string[];
  /**
   * Server-computed list of cashier pages with display labels and icon keys.
   * Used to render labels and resolve icons from the database (Page table).
   */
  pages?: Array<{
    pathPattern: string;
    displayName: string;
    icon: string | null;
  }>;
  /**
   * Display name of the currently logged-in user. Shown in the sidebar footer.
   */
  userName?: string;
  /**
   * Email of the currently logged-in user. Shown as muted secondary text.
   */
  userEmail?: string;
}

export function CashierSidebar({
  visibleHrefs,
  pages,
  userName,
  userEmail,
}: CashierSidebarProps) {
  const pathname = usePathname();

  const entries = (visibleHrefs ?? [])
    .map((href) => {
      const dbPage = pages?.find((p) => p.pathPattern === href);
      if (!dbPage) return null;
      const Icon = getPageIcon(dbPage.icon);
      return { href, label: dbPage.displayName, Icon };
    })
    .filter((e): e is NonNullable<typeof e> => e !== null);

  return (
    <aside className="w-64 border-r bg-card min-h-screen p-4 flex flex-col">
      <div className="flex items-center gap-2 mb-8">
        <span className="text-xl font-semibold">CourtAccess</span>
        <Badge variant="secondary">Cashier</Badge>
      </div>

      <nav className="flex flex-col gap-1 flex-1">
        {entries.map(({ href, label, Icon }) => {
          const isActive =
            href === '/cashier'
              ? pathname === '/cashier'
              : pathname.startsWith(href);

          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'inline-flex items-center justify-start gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-muted',
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground'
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
      router.replace('/auth/cashier/login');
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
