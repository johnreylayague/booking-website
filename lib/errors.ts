/**
 * Thrown when the session exists but is invalid or expired.
 * Caught by the admin error boundary which renders "Session expired"
 * with a "Sign in again" link — retrying the same request will fail
 * the same way, so no retry button is shown.
 */
export class SessionExpiredError extends Error {
  constructor(message = 'Session expired. Please sign in again.') {
    super(message);
    this.name = 'SessionExpiredError';
  }
}

/**
 * Thrown when the user lacks permission to access a page.
 * Caught by the admin error boundary which renders "Access denied"
 * with a "Go home" link — retrying will fail the same way.
 */
export class ForbiddenPageError extends Error {
  constructor(message = "You don't have access to this page.") {
    super(message);
    this.name = 'ForbiddenPageError';
  }
}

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
  perms: string[];
  constructor(path: string, perms: string[]) {
    super(`No matching page for "${path}"`);
    this.name = 'NoMatchingPageError';
    this.perms = perms;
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

/**
 * Thrown when a database invariant is violated (e.g., a nested create
 * returned the wrong number of rows, or a required unique row is missing).
 * Indicates a code/schema mismatch — should be loud, not swallowed.
 */
export class InvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvariantError';
  }
}
