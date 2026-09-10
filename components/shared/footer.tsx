import { Suspense } from 'react';
import { CalendarIcon, MapPinIcon, PhoneIcon } from 'lucide-react';

import { Copyright } from '@/components/shared/copyright';

export function Footer() {
  return (
    <footer className="border-t bg-muted/50">
      <div className="container py-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <CalendarIcon className="size-5" />
              <span className="font-heading font-semibold">CourtBook</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Your premier destination for court bookings across the
              Philippines. Find and book sports facilities near you.
            </p>
          </div>

          <div>
            <h4 className="font-heading font-semibold mb-4">Quick Links</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <a href="/" className="hover:text-foreground">
                  Browse Courts
                </a>
              </li>
              <li>
                <a href="/customer/bookings" className="hover:text-foreground">
                  My Bookings
                </a>
              </li>
              <li>
                <a href="/auth/customer" className="hover:text-foreground">
                  Sign In
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-heading font-semibold mb-4">Contact Us</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <MapPinIcon className="size-4" />
                Metro Manila, Philippines
              </li>
              <li className="flex items-center gap-2">
                <PhoneIcon className="size-4" />
                +63 2 8888 8888
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t text-center text-sm text-muted-foreground">
          {/* <Suspense
            fallback={
              <p className="italic text-muted-foreground/60">
                &copy; CourtBook. Loading year...
              </p>
            }
          >
            <Copyright />
          </Suspense> */}
        </div>
      </div>
    </footer>
  );
}
