/**
 * Reserved system identifiers — system roles and groups that cannot be deleted or edited.
 */

export const SYSTEM_ROLE_SLUGS = [
  'admin',
  'super-admin',
  'staff',
  'customer',
] as const;

export type SystemRoleSlug = (typeof SYSTEM_ROLE_SLUGS)[number];

export const SYSTEM_GROUP_SLUGS = [
  'administrators',
  'super-admins',
  'staff-team',
  'customers',
] as const;

export type SystemGroupSlug = (typeof SYSTEM_GROUP_SLUGS)[number];
