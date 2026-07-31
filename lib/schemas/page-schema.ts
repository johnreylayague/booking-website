import { z } from 'zod';

// ─────────────────────────────────────────────────────────────────────────────
// Primitives
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Path pattern. Letters, digits, dashes, slashes, and `*`/`**` wildcards.
 * Must start with `/`. Examples: `/admin/rbac`, `/admin/courts/*`, `/api/v1/**`.
 */
export const pathPatternSchema = z
  .string()
  .trim()
  .min(1, 'Required')
  .startsWith('/', 'Must start with /')
  .max(255, 'Must be 255 characters or fewer')
  .regex(
    /^\/[a-zA-Z0-9\-_/*]+$/,
    'Use letters, digits, dashes, slashes, and * wildcards'
  );

/**
 * Display name — trimmed, non-empty.
 */
export const displayNameSchema = z
  .string()
  .trim()
  .min(2, 'Must be at least 2 characters')
  .max(64, 'Must be 64 characters or fewer');

/**
 * Optional description.
 */
export const descriptionSchema = z
  .string()
  .trim()
  .max(500, 'Must be 500 characters or fewer')
  .optional()
  .or(z.literal(''));

/**
 * Required permission key. Optional.
 */
export const requiredPermissionSchema = z
  .string()
  .trim()
  .max(191, 'Must be 191 characters or fewer')
  .optional()
  .or(z.literal(''));

/**
 * Required group ID. Optional. UUID v4 or empty string (which coerces to null
 * server-side, meaning "no group gate"). FK to auth_group.id with onDelete:
 * SetNull at the DB layer; the server action verifies the group exists before
 * writing so the FK can never reject a valid form value.
 */
export const requiredGroupIdSchema = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v),
    { message: 'Must be a valid group id (uuid) or empty' }
  )
  .optional()
  .or(z.literal(''));

export const sortOrderSchema = z.number().int().default(0);
export const isActiveSchema = z.boolean().default(true);

/**
 * Route type enum.
 */
export const routeTypeSchema = z.enum(['UI', 'API']);

// ─────────────────────────────────────────────────────────────────────────────
// Forms
// ─────────────────────────────────────────────────────────────────────────────

export const pageFormSchema = z.object({
  pathPattern: pathPatternSchema,
  displayName: displayNameSchema,
  description: descriptionSchema,
  requiredPermission: requiredPermissionSchema,
  requiredGroupId: requiredGroupIdSchema,
  routeType: routeTypeSchema,
  parentId: z.string().trim().nullish(),
  sortOrder: sortOrderSchema,
  isActive: isActiveSchema,
});

export type PageFormData = z.infer<typeof pageFormSchema>;

export const pageUpdateSchema = z.object({
  displayName: displayNameSchema,
  description: descriptionSchema,
  requiredPermission: requiredPermissionSchema,
  requiredGroupId: requiredGroupIdSchema,
  routeType: routeTypeSchema,
  parentId: z.string().trim().nullish(),
  sortOrder: sortOrderSchema,
  isActive: isActiveSchema,
});

export type PageUpdateData = z.infer<typeof pageUpdateSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// Form state
// ─────────────────────────────────────────────────────────────────────────────

export type PageFormState =
  | { success: true; message: string }
  | { success: false; errors: Record<string, string[]> }
  | null;

// ─────────────────────────────────────────────────────────────────────────────
// Tab whitelist (for the RBAC admin Pages tab)
// ─────────────────────────────────────────────────────────────────────────────

export const PAGE_TABS = ['pages'] as const;
export type PageTab = (typeof PAGE_TABS)[number];
export const DEFAULT_PAGE_TAB: PageTab = 'pages';
