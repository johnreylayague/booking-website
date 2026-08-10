'use client';

import { Button } from '@/components/ui/button';

type Props = {
  fullName: string;
  phoneNumber?: string | null;
  onOpenCustomer: () => void;
};

export function CustomerFilledState({ fullName, phoneNumber, onOpenCustomer }: Props) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-medium">{fullName}</p>
      {phoneNumber && <p className="text-sm text-muted-foreground">{phoneNumber}</p>}
      <Button variant="link" onClick={onOpenCustomer} data-testid="cashier-change-customer-btn" className="self-start p-0 h-auto">
        Change
      </Button>
    </div>
  );
}
