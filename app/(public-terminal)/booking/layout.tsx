import { CashierHeader } from './_components/cashier-header';

export default function CashierBookingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <CashierHeader />
      <main className="flex-1">{children}</main>
    </div>
  );
}
