'use client';

import { Button } from '@/components/ui/button';

type Props = {
  onOpenCustomer: () => void;
};

export function CustomerEmptyState({ onOpenCustomer }: Props) {
  return (
    <Button className="w-full" onClick={onOpenCustomer} data-testid="cashier-customer-cta">
      Select Customer
    </Button>
  );
}
