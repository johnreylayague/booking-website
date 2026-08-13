'use client';

import Link from 'next/link';
import { useState } from 'react';
import { MenuIcon, XIcon } from 'lucide-react';

export function MobileMenuToggle({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <button
        className="md:hidden"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
      >
        {mobileMenuOpen ? <XIcon /> : <MenuIcon />}
      </button>

      {mobileMenuOpen && (
        <div className="md:hidden border-t p-4">
          <nav className="flex flex-col gap-4">
            <Link href="/" onClick={() => setMobileMenuOpen(false)}>
              Courts
            </Link>
            <Link href="/customer" onClick={() => setMobileMenuOpen(false)}>
              Dashboard
            </Link>
            <Link href="/customer/bookings" onClick={() => setMobileMenuOpen(false)}>
              My Bookings
            </Link>
            {children}
          </nav>
        </div>
      )}
    </>
  );
}
