/**
 * Shared pagination primitives — used by every `getXxxPaginated` / `findXxxPaginated`
 * DTO across `data/*` and consumed by the admin list services.
 */

export interface PaginationParams {
  page: number;
  pageSize: number;
  search?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
