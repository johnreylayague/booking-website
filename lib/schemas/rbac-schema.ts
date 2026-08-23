import { z } from 'zod';
import { ActionResult } from '@/utils/action-result';

// ─────────────────────────────────────────────────────────────────────────────
// Shared primitives
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Lowercase, dash-separated identifier. Used for role slugs and group slugs.
 * Length 2-32; must start with a letter.
 */
export const slugSchema = z
  .string()
  .trim()
  .min(2, 'Must be at least 2 characters')
  .max(32, 'Must be 32 characters or fewer')
  .regex(
    /^[a-z][a-z0-9-]*$/,
    'Use lowercase letters, digits, and dashes; must start with a letter'
  )
  .transform((s) => s.toLowerCase());

/**
 * Resource or action segment. Same grammar as slug but with no min length
 * (single chars like `*` are valid for action).
 */
export const segmentSchema = z
  .string()
  .trim()
  .max(32, 'Must be 32 characters or fewer')
  .regex(
    /^[a-z][a-z0-9-]*$/,
    'Use lowercase letters, digits, and dashes; must start with a letter'
  )
  .transform((s) => s.toLowerCase());

/**
 * Permission action — allows `*` wildcard on its own.
 */
export const actionSchema = z
  .string()
  .trim()
  .min(1, 'Required')
  .max(32, 'Must be 32 characters or fewer')
  .regex(/^[a-z*.\-]+$/, 'Use lowercase letters only; `*` and `.` are allowed')
  .transform((s) => s.toLowerCase());

/**
 * Optional description — trimmed, can be empty string (will be normalized to null
 * by the server action if needed). Limit to a sensible description length.
 */
export const descriptionSchema = z
  .string()
  .trim()
  .max(500, 'Must be 500 characters or fewer')
  .optional()
  .or(z.literal(''));

/**
 * Human-readable name — kept simple, trimmed, non-empty.
 */
export const displayNameSchema = z
  .string()
  .trim()
  .min(2, 'Must be at least 2 characters')
  .max(64, 'Must be 64 characters or fewer');

// ─────────────────────────────────────────────────────────────────────────────
// Permission form
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Permission create/edit form. The `key` field is server-derived from
 * `resource.action` and validated for equality via superRefine — users
 * cannot enter a key that contradicts the resource/action.
 */
export const permissionFormSchema = z
  .object({
    resource: segmentSchema,
    action: actionSchema,
    key: z.string().trim().min(1, 'Required'),
  })
  .superRefine((data, ctx) => {
    const expected = `${data.resource}.${data.action}`;
    if (data.key !== expected) {
      ctx.addIssue({
        code: 'custom',
        path: ['key'],
        message: `Key must equal "${expected}"`,
      });
    }
  });

export type PermissionFormData = z.infer<typeof permissionFormSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// Role form
// ─────────────────────────────────────────────────────────────────────────────

export const roleFormSchema = z.object({
  slug: slugSchema,
  name: displayNameSchema,
  description: descriptionSchema,
});

export type RoleFormData = z.infer<typeof roleFormSchema>;

/**
 * Edit form — slug is locked (immutable after creation).
 */
export const roleEditSchema = z.object({
  name: displayNameSchema,
  description: descriptionSchema,
});

export type RoleEditData = z.infer<typeof roleEditSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// Group form
// ─────────────────────────────────────────────────────────────────────────────

export const groupFormSchema = z.object({
  slug: slugSchema,
  name: displayNameSchema,
  description: descriptionSchema,
});

export type GroupFormData = z.infer<typeof groupFormSchema>;

export const groupEditSchema = z.object({
  name: displayNameSchema,
  description: descriptionSchema,
});

export type GroupEditData = z.infer<typeof groupEditSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// Assignment schemas
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generic id-array with deduplication. Used by every `setX` action.
 * Coerces incoming FormData strings to integers (the server-side FK columns
 * are now `Int` after the RBAC id/uuid split).
 */
export const idListSchema = z
  .array(z.coerce.number().int().positive('Invalid ID'))
  .transform((arr) => [...new Set(arr)]);

/**
 * `Better Auth` user IDs are still strings (the `user` table is unchanged
 * by the RBAC id/uuid split). Use this for user-id form fields.
 */
export const userIdListSchema = z
  .array(z.string().trim().min(1, 'Invalid ID'))
  .transform((arr) => [...new Set(arr)]);

export const setRolePermissionsSchema = z.object({
  roleId: z.coerce.number().int().positive('Required'),
  permissionIds: idListSchema,
});
export type SetRolePermissionsData = z.infer<typeof setRolePermissionsSchema>;

export const setGroupRolesSchema = z.object({
  groupId: z.coerce.number().int().positive('Required'),
  roleIds: idListSchema,
});
export type SetGroupRolesData = z.infer<typeof setGroupRolesSchema>;

export const setGroupMembersSchema = z.object({
  groupId: z.coerce.number().int().positive('Required'),
  userIds: userIdListSchema,
});
export type SetGroupMembersData = z.infer<typeof setGroupMembersSchema>;

export const setUserGroupsSchema = z.object({
  userId: z.string().trim().min(1, 'Required'),
  groupIds: idListSchema,
});
export type SetUserGroupsData = z.infer<typeof setUserGroupsSchema>;

export const setUserRolesSchema = z.object({
  userId: z.string().trim().min(1, 'Required'),
  roleIds: idListSchema,
});
export type SetUserRolesData = z.infer<typeof setUserRolesSchema>;

/**
 * Admin-created user form. Email + name + initial password + optional
 * initial group/role memberships. Password rules mirror the public
 * signup policy (see lib/schemas/auth-schema.ts).
 */
export const adminCreateUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email'),
  name: displayNameSchema,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or fewer'),
  groupIds: idListSchema,
  roleIds: idListSchema,
});
export type AdminCreateUserData = z.infer<typeof adminCreateUserSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// Form state shape (consistent across all RBAC actions)
// ─────────────────────────────────────────────────────────────────────────────

export type RbacFormState =
  | { type: typeof ActionResult.SUCCESS; message?: string }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: Record<string, string[]>;
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

// ─────────────────────────────────────────────────────────────────────────────
// Tab whitelist (server-side, used by page)
// ─────────────────────────────────────────────────────────────────────────────

export const RBAC_TABS = ['roles', 'permissions', 'groups', 'users'] as const;
export type RbacTab = (typeof RBAC_TABS)[number];
export const DEFAULT_RBAC_TAB: RbacTab = 'roles';

export function parseRbacTab(value: string | undefined): RbacTab {
  if (value && (RBAC_TABS as readonly string[]).includes(value)) {
    return value as RbacTab;
  }
  return DEFAULT_RBAC_TAB;
}
