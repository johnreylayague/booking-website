'use client';

import { PaymentMethod } from '@/prisma/generated/prisma/enums';
import { PAYMENT_METHOD_LABELS } from '@/constants/booking';
import { formatPeso } from '@/utils/date-format';

type Props = {
  method: PaymentMethod;
  cashTendered?: number | null;
  cashChange?: number | null;
  paymentReference?: string | null;
  onOpenPayment: () => void;
};

export function PaymentFilledState({
  method,
  cashTendered,
  cashChange,
  paymentReference,
  onOpenPayment,
}: Props) {
  const methodLabel = PAYMENT_METHOD_LABELS[method];

  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm">
        <span className="font-medium">Method:</span> {methodLabel}
      </p>
      {method === PaymentMethod.CASH &&
        cashTendered !== undefined &&
        cashTendered !== null && (
          <>
            <p className="text-sm">
              <span className="font-medium">Tendered:</span>{' '}
              {formatPeso(cashTendered)}
            </p>
            {cashChange !== undefined && cashChange !== null && (
              <p className="text-sm">
                <span className="font-medium">Change:</span>{' '}
                {formatPeso(cashChange)}
              </p>
            )}
          </>
        )}
      {method !== PaymentMethod.CASH && paymentReference && (
        <p className="text-sm">
          <span className="font-medium">Ref:</span> {paymentReference}
        </p>
      )}
      <button
        type="button"
        onClick={onOpenPayment}
        data-testid="cashier-edit-payment-btn"
        className="self-start p-0 h-auto text-sm font-medium text-primary underline underline-offset-2 hover:text-primary/80"
      >
        Edit
      </button>
    </div>
  );
}
