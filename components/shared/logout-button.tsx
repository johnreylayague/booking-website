'use client';

import { ComponentProps } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

interface LogoutButtonProps extends ComponentProps<typeof Button> {
  loadingText?: string;
  children?: React.ReactNode;
}

export function LogoutButton({
  loadingText = 'Logging out...',
  children = 'Logout',
  disabled,
  ...props
}: LogoutButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending || disabled} {...props}>
      {pending ? (
        <>
          <Loader2 className="mr-2 size-4 animate-spin" />
          {loadingText}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
