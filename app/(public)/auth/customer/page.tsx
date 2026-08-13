import { Suspense } from "react";
import { CustomerAuthTabs } from "./_components/customer-auth-tabs";
import { CustomerAuthTabsFallback } from "./_components/customer-auth-tabs-fallback";

export default function CustomerAuthPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Customer Account</h1>
          <p className="text-muted-foreground mt-1">
            Sign in or create an account to manage your bookings
          </p>
        </div>
        <Suspense fallback={<CustomerAuthTabsFallback />}>
          <CustomerAuthTabs />
        </Suspense>
      </div>
    </div>
  );
}
