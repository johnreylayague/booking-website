'use client';

type Props = {
  method: 'CASH' | 'GCASH' | 'MAYA' | 'CARD';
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
  const methodLabel = method === 'CASH' ? 'Cash' : method === 'GCASH' ? 'GCash' : method === 'MAYA' ? 'Maya' : 'Card';

  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm">
        <span className="font-medium">Method:</span> {methodLabel}
      </p>
      {method === 'CASH' && cashTendered !== undefined && cashTendered !== null && (
        <>
          <p className="text-sm">
            <span className="font-medium">Tendered:</span> ₱{cashTendered.toFixed(2)}
          </p>
          {cashChange !== undefined && cashChange !== null && (
            <p className="text-sm">
              <span className="font-medium">Change:</span> ₱{cashChange.toFixed(2)}
            </p>
          )}
        </>
      )}
      {method !== 'CASH' && paymentReference && (
        <p className="text-sm">
          <span className="font-medium">Ref:</span> {paymentReference}
        </p>
      )}
      <button
        type="button"
        onClick={onOpenPayment}
        data-testid="cashier-edit-payment-btn"
        className="self-start p-0 h-auto text-sm font-medium text-blue-600 underline underline-offset-2 hover:text-blue-700"
      >
        Edit
      </button>
    </div>
  );
}
