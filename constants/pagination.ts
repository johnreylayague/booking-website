/**
 * Pagination constants shared by every paginated admin and cashier table.
 *
 * Single source of truth for the page-size dropdown and the bounds applied
 * when parsing the `pageSize` search param. Keeping the clamp here means the
 * dropdown options and the server-side cap can never drift apart.
 */

/** Page-size choices offered in the pagination dropdown. */
export const PAGE_SIZE_OPTIONS = [10, 25, 50];

/** Page size used when the URL omits `pageSize` or supplies an unusable value. */
export const DEFAULT_PAGE_SIZE = 10;

/** Upper bound on `pageSize`, guarding against hand-edited URLs. */
export const MAX_PAGE_SIZE = 100;
