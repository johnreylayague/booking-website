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
 * Required user kind. Optional. Server-validated against the UserKind enum values.
 */
export const requiredUserKindSchema = z
  .string()
  .refine(
    (v) => v === '' || v === 'admin' || v === 'staff' || v === 'customer' || v === 'guest',
    { message: 'Invalid user kind' }
  )
  .optional();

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
  requiredUserKind: requiredUserKindSchema,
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
  requiredUserKind: requiredUserKindSchema,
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
