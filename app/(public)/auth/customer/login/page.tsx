import { CustomerLoginForm } from "./_components/customer-login-form";

export default function CustomerLoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Customer Login</h1>
          <p className="text-muted-foreground mt-1">
            Sign in to manage your bookings
          </p>
        </div>
        <CustomerLoginForm />
      </div>
    </div>
  );
}
