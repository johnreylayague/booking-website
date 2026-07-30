import Link from 'next/link';
import { auth } from '@/lib/auth';
import { logout } from '@/lib/actions/auth-actions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, UserIcon } from 'lucide-react';
import { MobileMenuToggle } from './mobile-menu';
import {
  isAdminOrStaff,
  isCustomer,
  type UserKind,
} from '@/lib/auth/user-kind';

type BetterAuthSessionResponse = Awaited<
  ReturnType<typeof auth.api.getSession>
>;

interface NavbarProps {
  user: BetterAuthSessionResponse;
  userKind: UserKind;
}

export async function Navbar({ user, userKind }: NavbarProps) {
  const sessionUser = user?.user ?? null;
  const showCustomerLinks = isCustomer(userKind);
  const showAdminLink = isAdminOrStaff(userKind);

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
          {showCustomerLinks && (
            <Link
              href="/customer/bookings"
              className="text-sm font-medium hover:text-foreground/80"
            >
              My Bookings
            </Link>
          )}
          {showAdminLink && (
            <Link
              href="/admin"
              className="text-sm font-medium hover:text-foreground/80"
            >
              Admin Console
            </Link>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-4">
          {sessionUser && showCustomerLinks ? (
            <div className="flex items-center gap-4">
              <Link href="/customer/profile">
                <Button variant="ghost" size="sm">
                  <UserIcon className="size-4 mr-2" />
                  {sessionUser.name}
                </Button>
              </Link>
              <form action={logout}>
                <Button variant="outline" size="sm" type="submit">
                  Logout
                </Button>
              </form>
            </div>
          ) : sessionUser ? (
            // Admin / staff — show name + logout only, no customer-only links.
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-muted-foreground">
                {sessionUser.name}
              </span>
              <form action={logout}>
                <Button variant="outline" size="sm" type="submit">
                  Logout
                </Button>
              </form>
            </div>
          ) : (
            <Link href="/auth">
              <Button size="sm">Sign In</Button>
            </Link>
          )}
        </div>

        <MobileMenuToggle user={sessionUser}>
          {showCustomerLinks && (
            <Link href="/customer/profile">
              <Button variant="ghost">
                <UserIcon className="size-4 mr-2" />
                {sessionUser?.name}
              </Button>
            </Link>
          )}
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