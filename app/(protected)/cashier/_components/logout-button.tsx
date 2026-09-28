'use client';

import { useTransition } from 'react';
import { LogOutIcon } from 'lucide-react';

import { logout } from '@/actions/auth-actions';
import { CASHIER_LOGIN_HREF } from '@/constants/routes';

export function LogoutButton() {
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logout(CASHIER_LOGIN_HREF);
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
