/**
 * Thrown when no session exists and one is required.
 * Caller should redirect to login.
 */
export class UnauthorizedError extends Error {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Thrown when the session exists but lacks the required permission.
 * Caller should redirect to /forbidden or hide the section.
 */
export class ForbiddenError extends Error {
  constructor(message = 'Access Forbidden') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

/**
 * Thrown when the pages table has no row for the requested path.
 * CONFIG error — loud failure, do NOT swallow.
 */
export class NoMatchingPageError extends Error {
  constructor(path: string) {
    super(`No matching page for "${path}"`);
    this.name = 'NoMatchingPageError';
  }
}

/**
 * Database query failed. Carries the context label for logs.
 */
export class QueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QueryError';
  }
}

/**
 * RBAC policy violation (reserved record, self-lockout, etc.).
 * `code` is a stable string callers can switch on.
 */
export class RbacPolicyError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = 'RbacPolicyError';
  }
}
