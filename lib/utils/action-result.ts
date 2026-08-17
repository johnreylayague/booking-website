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
  CONFLICT: 'conflict',
  OUT_OF_HOURS: 'out_of_hours',
  UNEXPECTED: 'unexpected',
} as const;

export type ActionResultType =
  (typeof ActionResult)[keyof typeof ActionResult];

/**
 * Generic discriminated result; concrete actions narrow the data payload per branch.
 * NOTE: `NO_MATCHING_PAGE` is intentionally excluded — it is page-access-specific
 * and not a general server-action result. Use `PageAccessResult` for page access flows.
 */
export type BaseActionResult<TValidation extends object = object> =
  | { type: typeof ActionResult.SUCCESS }
  | { type: typeof ActionResult.VALIDATION; message: string; errors: TValidation }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.CONFLICT; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };
