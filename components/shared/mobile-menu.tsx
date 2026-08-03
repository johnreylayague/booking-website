'use client';

import Link from 'next/link';
import { useState } from 'react';
import { MenuIcon, XIcon } from 'lucide-react';
import type { SessionUserDTO } from '@/data/auth';

interface MobileMenuToggleProps {
  user: SessionUserDTO | null;
  children: React.ReactNode;
}

export function MobileMenuToggle({ user, children }: MobileMenuToggleProps) {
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
            <Link href="/customer/bookings" onClick={() => setMobileMenuOpen(false)}>
              My Bookings
            </Link>
            {user ? (
              <>
                <Link href="/customer/profile" onClick={() => setMobileMenuOpen(false)}>
                  Profile
                </Link>
                {children}
              </>
            ) : (
              <Link href="/auth/customer/login" onClick={() => setMobileMenuOpen(false)}>
                Sign In
              </Link>
            )}
          </nav>
        </div>
      )}
    </>
  );
}
