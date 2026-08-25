import { redirect } from 'next/navigation';
import { requirePermission } from '@/services/permission-service';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { FORBIDDEN_PATH } from '@/constants/routes';
import { ROUTES } from '@/constants/routes-paths';
import { ActionResult } from '@/utils/action-result';

/**
 * Staff landing page.
 *
 * Guarded server-side via `requirePermission(STAFF_ACCESS)` — on deny we
 * redirect (server components may use `redirect()`; only server actions
 * are required to return objects). No data layer yet; this is a minimal
 * stub so the staff login redirect target exists.
 */
export default async function StaffHomePage() {
  const perm = await requirePermission(AUTH_PERMISSIONS.STAFF_ACCESS);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    redirect(ROUTES.AUTH_LOGIN);
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    redirect(FORBIDDEN_PATH);
  }
  if (perm.type === ActionResult.UNEXPECTED) {
    redirect(FORBIDDEN_PATH);
  }
  const user = perm.data;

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
