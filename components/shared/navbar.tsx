import Link from 'next/link';
import { auth } from '@/lib/auth';
import { logout } from '@/lib/actions/auth-actions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, UserIcon } from 'lucide-react';
import { MobileMenuToggle } from './mobile-menu';

type BetterAuthSessionResponse = Awaited<
  ReturnType<typeof auth.api.getSession>
>;

export async function Navbar({ user }: { user: BetterAuthSessionResponse }) {
  const sessionUser = user?.user ?? null;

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
          <Link
            href="/customer/bookings"
            className="text-sm font-medium hover:text-foreground/80"
          >
            My Bookings
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-4">
          {sessionUser ? (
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
          ) : (
            <Link href="/auth">
              <Button size="sm">Sign In</Button>
            </Link>
          )}
        </div>

        <MobileMenuToggle user={sessionUser}>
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
