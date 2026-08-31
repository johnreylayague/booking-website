'use client';

type Props = {
  fullName: string;
  phoneNumber?: string | null;
  onClearCustomer: () => void;
};

export function CustomerFilledState({
  fullName,
  phoneNumber,
  onClearCustomer,
}: Props) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-medium">{fullName}</p>
      {phoneNumber && (
        <p className="text-sm text-muted-foreground">{phoneNumber}</p>
      )}
      <button
        type="button"
        onClick={onClearCustomer}
        data-testid="cashier-change-customer-btn"
        className="self-start p-0 h-auto text-sm font-medium text-primary underline underline-offset-2 hover:text-primary/80"
      >
        Change
      </button>
    </div>
  );
}
