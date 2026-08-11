import { redirect } from 'next/navigation';

/**
 * Cashier home page — redirects to the walk-in POS.
 * The shared (protected)/layout.tsx has already verified access.
 */
export default async function CashierHomePage() {
  redirect('/cashier/pos');
}
