import { ActionResult } from '@/lib/utils/action-result';
import type { PageNavDTO } from '@/lib/dto/page';
import type { SessionUserDTO } from '@/data/auth';

/**
 * Discriminated union returned by `requirePageAccess`.
 * Mirrors the server-action/client-flow pattern: the caller narrows on `type`.
 *
 * Branches:
 *   - SUCCESS          → page + user + perms returned
 *   - UNAUTHORIZED     → no session; caller redirects to login
 *   - NO_MATCHING_PAGE → known path with no Page row; caller redirects to role dashboard
 *   - FORBIDDEN        → session exists but lacks page permission; caller redirects to /forbidden
 */

export type PageAccessSuccess = {
  type: typeof ActionResult.SUCCESS;
  page: PageNavDTO;
  user: SessionUserDTO;
  perms: string[];
};

export type PageAccessUnauthorized = {
  type: typeof ActionResult.UNAUTHORIZED;
  pathname: string;
};

export type PageAccessForbidden = {
  type: typeof ActionResult.FORBIDDEN;
  message: string;
};

export type PageAccessNoMatchingPage = {
  type: typeof ActionResult.NO_MATCHING_PAGE;
  pathname: string;
  perms: string[];
};

export type PageAccessResult =
  | PageAccessSuccess
  | PageAccessUnauthorized
  | PageAccessForbidden
  | PageAccessNoMatchingPage;
