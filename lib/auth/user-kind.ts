import 'server-only';
import { getUserPermissions, hasPermission } from './permissions';
import { PERMISSIONS } from './permissions-seed';

/**
 * Coarse user-kind classification used by the public navbar and other
 * "what should this user see on the marketing site?" surfaces.
 *
 * Distinct from `auth_role` slugs (which are DB-managed) and from the
 * fine-grained permission system. The kind is derived from the user's
 * effective permissions (admin > staff > customer > guest).
 */
export const USER_KINDS = {
  ADMIN: 'admin',
  STAFF: 'staff',
  CUSTOMER: 'customer',
  GUEST: 'guest',
} as const;

export type UserKind = (typeof USER_KINDS)[keyof typeof USER_KINDS];

export function isAdmin(kind: UserKind): boolean {
  return kind === USER_KINDS.ADMIN;
}

export function isStaff(kind: UserKind): boolean {
  return kind === USER_KINDS.STAFF;
}

export function isCustomer(kind: UserKind): boolean {
  return kind === USER_KINDS.CUSTOMER;
}

export function isGuest(kind: UserKind): boolean {
  return kind === USER_KINDS.GUEST;
}

export function isAdminOrStaff(kind: UserKind): boolean {
  return kind === USER_KINDS.ADMIN || kind === USER_KINDS.STAFF;
}

/**
 * Numeric rank for hierarchical kind checks. Higher = more privileged.
 * Admin satisfies any kind gate; staff satisfies staff/customer/guest;
 * customer satisfies customer/guest; guest satisfies only guest.
 *
 * The Page table's `requiredUserKind` can be a kind slug; the gate
 * uses `isAtLeast(userKind, requiredKind)` to evaluate.
 */
export const USER_KIND_RANK: Record<UserKind, number> = {
  [USER_KINDS.ADMIN]: 100,
  [USER_KINDS.STAFF]: 50,
  [USER_KINDS.CUSTOMER]: 10,
  [USER_KINDS.GUEST]: 0,
};

export function isAtLeast(userKind: UserKind, requiredKind: UserKind): boolean {
  return USER_KIND_RANK[userKind] >= USER_KIND_RANK[requiredKind];
}

/**
 * Resolve the user-kind from a session user id.
 * Returns GUEST when the user is not authenticated.
 *
 * Resolution order (first match wins):
 *  1. Has `admin.access`  → ADMIN
 *  2. Has `staff.access`  → STAFF
 *  3. Otherwise           → CUSTOMER
 *
 * Use this in any server component that needs to render different UI
 * depending on whether the visitor is a customer, an admin, or anonymous.
 */
export async function computeUserKind(
  userId: string | undefined
): Promise<UserKind> {
  if (!userId) return USER_KINDS.GUEST;

  const perms = await getUserPermissions(userId);
  if (hasPermission(perms, PERMISSIONS.ADMIN_ACCESS)) return USER_KINDS.ADMIN;
  if (hasPermission(perms, PERMISSIONS.STAFF_ACCESS)) return USER_KINDS.STAFF;
  return USER_KINDS.CUSTOMER;
}