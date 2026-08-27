import Link from 'next/link';
import { logout } from '@/actions/auth-actions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, UserIcon } from 'lucide-react';
import { MobileMenuToggle } from './mobile-menu';
import { type SessionUserDTO } from '@/data/auth';
import type { PageNavDTO } from '@/types/page';

interface AuthedNavbarProps {
  user: SessionUserDTO;
  /**
   * Server-computed list of customer pages with display labels.
   * Used to render the authed navbar links (DB-driven via the
   * `pages.customer.*` permission namespace).
   */
  pages?: PageNavDTO[];
}

/**
 * Navbar shown to signed-in users who can enter the customer section: logo,
 * public nav links, customer links (DB-driven via `pages` prop), and the
 * user/logout controls (desktop + mobile).
 *
 * Only reachable via the success path of the gate in `navbar.tsx` — a user
 * without `customers.access` gets `GuestNavbar` instead, so the customer
 * links need no further guarding here.
 *
 * Server component — `MobileMenuToggle` is the only client boundary and
 * `logout` is a server action passed straight to `<form action>`.
 */
export function AuthedNavbar({ user, pages }: AuthedNavbarProps) {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <CalendarIcon className="size-6" />
          <span className="font-heading text-lg font-semibold">
            CourtAccess
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          <Link
            href="/"
            className="text-sm font-medium hover:text-foreground/80"
          >
            Courts
          </Link>
          {(pages ?? []).map((p) => (
            <Link
              key={p.pathPattern}
              href={p.pathPattern}
              className="text-sm font-medium hover:text-foreground/80"
            >
              {p.displayName}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-4">
          <div className="flex items-center gap-4">
            <Link href="/customer/profile">
              <Button variant="ghost" size="sm">
                <UserIcon className="size-4 mr-2" />
                {user.name}
              </Button>
            </Link>
            <form action={logout}>
              <Button variant="outline" size="sm" type="submit">
                Logout
              </Button>
            </form>
          </div>
        </div>

        <MobileMenuToggle>
          {(pages ?? []).map((p) => (
            <Link key={p.pathPattern} href={p.pathPattern}>
              <Button variant="ghost" className="w-full justify-start">
                {p.displayName}
              </Button>
            </Link>
          ))}
          <Link href="/customer/profile">
            <Button variant="ghost">
              <UserIcon className="size-4 mr-2" />
              {user.name}
            </Button>
          </Link>
          <form action={logout}>
            <Button variant="outline" type="submit">
              Logout
            </Button>
          </form>
        </MobileMenuToggle>
      </div>
    </header>
  );
}
