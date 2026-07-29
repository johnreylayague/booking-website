import { StaffLoginForm } from "./_components/staff-login-form";

export default function StaffLoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Staff Login</h1>
          <p className="text-muted-foreground mt-1">
            Sign in to access the staff dashboard
          </p>
        </div>
        <StaffLoginForm />
      </div>
    </div>
  );
}
