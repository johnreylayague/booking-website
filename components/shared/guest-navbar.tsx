import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { CalendarIcon } from 'lucide-react';
import { CUSTOMER_LOGIN_HREF } from '@/constants/routes';

/**
 * Navbar shown to signed-out visitors: logo, public nav links, and a
 * Sign In call to action.
 */
export function GuestNavbar() {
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

        <div className="hidden md:flex items-center gap-4">
          <Link href={CUSTOMER_LOGIN_HREF}>
            <Button size="sm">Sign In</Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
