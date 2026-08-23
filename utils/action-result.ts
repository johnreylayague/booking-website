/**
 * Shared action result discriminators.
 *
 * Server actions return a discriminated union tagged by `type`.
 * Each branch carries a human-readable `message` for the client.
 *
 * Currently scoped to bookCourt, but `ActionResultType` is the
 * generic union — extend as other actions need new branches.
 */

export const ActionResult = {
  SUCCESS: 'success',
  VALIDATION: 'validation',
  UNAUTHORIZED: 'unauthorized',
  FORBIDDEN: 'forbidden',
  NO_MATCHING_PAGE: 'no_matching_page',
  NOT_FOUND: 'not_found',
  CONFLICT: 'conflict',
  OUT_OF_HOURS: 'out_of_hours',
  UNEXPECTED: 'unexpected',
  BUSINESS_RULE_VIOLATION: 'business_rule_violation',
} as const;

export type ActionResultType = (typeof ActionResult)[keyof typeof ActionResult];

/**
 * Generic discriminated result; prefer composing narrow unions from the per-branch
 * types above (`SuccessResult<T>`, `ValidationResult<T>`, etc.) for new code.
 * `BaseActionResult<TValidation>` remains for legacy callers.
 * NOTE: `NO_MATCHING_PAGE` is intentionally excluded — page-access only.
 */
export type BaseActionResult<TValidation extends object = object> =
  | { type: typeof ActionResult.SUCCESS }
  | ValidationResult<TValidation>
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | ConflictResult<TValidation>
  | { type: typeof ActionResult.UNEXPECTED; message: string };

// Shared per-branch result shapes — compose these into service-specific
// discriminated unions. Each service declares the exact branches it returns,
// giving honest narrowing at every consumer without forcing a shared `T`
// across all branches.
export type SuccessResult<T> = {
  type: typeof ActionResult.SUCCESS;
  data: T;
  message: string;
};

export type UnauthorizedResult = {
  type: typeof ActionResult.UNAUTHORIZED;
  data: null;
  message: string;
};

export type ForbiddenResult = {
  type: typeof ActionResult.FORBIDDEN;
  data: null;
  message: string;
};

/** Page-access branch — generic because carried `data` varies per caller. */
export type NoMatchingPageResult<T> = {
  type: typeof ActionResult.NO_MATCHING_PAGE;
  data: T;
  message: string;
};

export type NotFoundResult = {
  type: typeof ActionResult.NOT_FOUND;
  data: null;
  message: string;
};

export type UnexpectedResult = {
  type: typeof ActionResult.UNEXPECTED;
  data: null;
  message: string;
};

/** Per-branch result type — VALIDATION carries `errors: TValidation`. */
export type ValidationResult<TValidation> = {
  type: typeof ActionResult.VALIDATION;
  message: string;
  errors: TValidation;
};

/** Per-branch result type — CONFLICT carries `errors: TConflict`. */
export type ConflictResult<TConflict> = {
  type: typeof ActionResult.CONFLICT;
  message: string;
  errors: TConflict;
};

/**
 * Per-branch result type — service-layer business rule violation.
 * Use when a known business rule blocks the operation (e.g. "venue has active
 * bookings and cannot be deleted"). Unlike `UnexpectedResult`, this is NOT a
 * thrown/unhandled error — the service reached a deliberate decision.
 *
 * The action layer typically maps this to a `ValidationResult` (form error)
 * or `ConflictResult` (per the consumer's UX preference).
 */
export type BusinessRuleViolationResult = {
  type: typeof ActionResult.BUSINESS_RULE_VIOLATION;
  data: null;
  message: string;
};
