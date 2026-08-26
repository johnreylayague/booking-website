import { requirePermission } from '@/services/permission-service';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { ActionResult } from '@/utils/action-result';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { LOGIN_ROUTES } from '@/constants/routes';

const STAFF_LOGIN_HREF = LOGIN_ROUTES['/staff'];

/**
 * Staff landing page.
 *
 * Guarded server-side via `requirePermission(STAFF_ACCESS)`.
 * Inline error views match the error-ui-pattern doc.
 */
export default async function StaffHomePage() {
  const perm = await requirePermission(AUTH_PERMISSIONS.STAFF_ACCESS);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={STAFF_LOGIN_HREF} />;
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }
  if (perm.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={perm.message} />;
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
