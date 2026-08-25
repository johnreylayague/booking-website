import 'server-only';

export type AuthState =
  { signedIn: false } | { signedIn: true; dashboard: string };

/**
 * Re-exports for layout-level guards. Option A — plain passthrough, no
 * logic to add; action/page layer handles errors.
 */
export { getSessionUserDTO } from '@/data/auth';
export { getUserPermissions } from '@/data/permissions-dto';
