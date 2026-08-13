import { CashierLoginForm } from "./_components/cashier-login-form";

export default function CashierLoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Cashier Login</h1>
          <p className="text-muted-foreground mt-1">
            Sign in to access the cashier dashboard
          </p>
        </div>
        <CashierLoginForm />
      </div>
    </div>
  );
}
