import { requireStaff } from '@/actions/auth-actions';

/**
 * Staff landing page.
 *
 * Guarded server-side via `requireStaff()` — redirects to `/auth/login`
 * (or `/forbidden`) on auth/permission failure. No data layer yet; this
 * is a minimal stub so the staff login redirect target exists.
 */
export default async function StaffHomePage() {
  const user = await requireStaff();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Staff Home</h1>
        <p className="text-muted-foreground">
          Signed in as {user.name} ({user.email})
        </p>
      </div>
    </div>
  );
}
