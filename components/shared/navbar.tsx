import Link from 'next/link';
import { logout } from '@/actions/auth-actions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, UserIcon } from 'lucide-react';
import { MobileMenuToggle } from './mobile-menu';
import { requireSectionAccess } from '@/services/customer-service';
import { getSessionUserDTO } from '@/data/auth';
import { ForbiddenError } from '@/lib/errors';
import { PROTECTED_PREFIXES } from '@/constants/routes';

function GuestNavbar() {
  return (
    <div className="hidden md:flex items-center gap-4">
      <Link href="/auth/customer/login">
        <Button size="sm">Sign In</Button>
      </Link>
    </div>
  );
}

function AuthedNavbar({
  user,
  showCustomerLinks,
}: {
  user: NonNullable<Awaited<ReturnType<typeof getSessionUserDTO>>>;
  showCustomerLinks: boolean;
}) {
  return (
    <>
      <div className="hidden md:flex items-center gap-4">
        {showCustomerLinks ? (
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
        ) : (
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-muted-foreground">
              {user.name}
            </span>
            <form action={logout}>
              <Button variant="outline" size="sm" type="submit">
                Logout
              </Button>
            </form>
          </div>
        )}
      </div>

      <MobileMenuToggle>
        {showCustomerLinks && (
          <Link href="/customer/profile">
            <Button variant="ghost">
              <UserIcon className="size-4 mr-2" />
              {user.name}
            </Button>
          </Link>
        )}
        <form action={logout}>
          <Button variant="outline" type="submit">
            Logout
          </Button>
        </form>
      </MobileMenuToggle>
    </>
  );
}

export async function Navbar() {
  // getSessionUserDTO is cache()-wrapped — no perf cost from re-fetch
  // inside requireSectionAccess.
  const user = await getSessionUserDTO();
  if (!user) {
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
          </nav>

          <GuestNavbar />
        </div>
      </header>
    );
  }

  // Signed in: gate the customer section against the user's permissions.
  // requireSectionAccess throws ForbiddenError when the user lacks the
  // permission; that means "no customer links in the navbar".
  // NoMatchingPageError (config) propagates so misconfig fails loudly.
  // PROTECTED_PREFIXES.CUSTOMER is the same constant proxy.ts uses —
  // single source of truth for protected sections.
  let showCustomerLinks = false;
  try {
    await requireSectionAccess(PROTECTED_PREFIXES.CUSTOMER);
    showCustomerLinks = true;
  } catch (e) {
    if (!(e instanceof ForbiddenError)) {
      throw e;
    }
  }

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
        </nav>

        <AuthedNavbar user={user} showCustomerLinks={showCustomerLinks} />
      </div>
    </header>
  );
}
