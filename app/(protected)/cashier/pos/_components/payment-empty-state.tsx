'use client';

import { Button } from '@/components/ui/button';

type Props = {
  onOpenPayment: () => void;
  disabled?: boolean;
};

export function PaymentEmptyState({ onOpenPayment, disabled }: Props) {
  return (
    <Button className="w-full" onClick={onOpenPayment} data-testid="cashier-payment-cta" disabled={disabled}>
      Take Payment
    </Button>
  );
}
