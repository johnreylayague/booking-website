import { z } from 'zod';
import { PAGE_ICONS, type PageIconKey } from '@/utils/page-icons';
import { ActionResult } from '@/utils/action-result';

const PAGE_ICON_KEYS = Object.keys(PAGE_ICONS) as [
  PageIconKey,
  ...PageIconKey[],
];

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
 * Optional page parent ID. Integer ID (the FK to `page.id`).
 */
export const parentIdSchema = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  z.coerce.number().int().positive().nullable()
);

/**
 * Optional page icon key. Must match a key in `PAGE_ICONS`. An empty
 * string is allowed (means "no icon") and the action coerces it to
 * `null` before persisting. Derived from `PageIconKey` so the form,
 * the schema, and the sidebar resolver all stay in sync.
 */
export const pageIconKeySchema = z
  .string()
  .trim()
  .max(64, 'Must be 64 characters or fewer')
  .refine(
    (v) => v === '' || (PAGE_ICON_KEYS as readonly string[]).includes(v),
    { message: 'Unknown icon key' }
  )
  .optional()
  .or(z.literal(''));

export const sortOrderSchema = z.coerce.number().int().default(0);
export const isActiveSchema = z.preprocess(
  (v) => v === true || v === 'true',
  z.boolean()
);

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
  routeType: routeTypeSchema,
  parentId: parentIdSchema,
  sortOrder: sortOrderSchema,
  isActive: isActiveSchema,
  icon: pageIconKeySchema,
});

export type PageFormData = z.infer<typeof pageFormSchema>;

export const pageUpdateSchema = z.object({
  displayName: displayNameSchema,
  description: descriptionSchema,
  requiredPermission: requiredPermissionSchema,
  routeType: routeTypeSchema,
  parentId: parentIdSchema,
  sortOrder: sortOrderSchema,
  isActive: isActiveSchema,
  icon: pageIconKeySchema,
});

export type PageUpdateData = z.infer<typeof pageUpdateSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// Form state
// ─────────────────────────────────────────────────────────────────────────────

export type PageFormState =
  | { type: typeof ActionResult.SUCCESS }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: Record<string, string[]>;
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

// ─────────────────────────────────────────────────────────────────────────────
// Tab whitelist (for the RBAC admin Pages tab)
// ─────────────────────────────────────────────────────────────────────────────

export const PAGE_TABS = ['pages'] as const;
export type PageTab = (typeof PAGE_TABS)[number];
export const DEFAULT_PAGE_TAB: PageTab = 'pages';
