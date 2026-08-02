import 'server-only';
import { getAllActivePages } from '@/lib/queries/pages';
import type { PageMatchDTO, PageNavDTO } from '@/lib/dto/page';

/**
 * Match a request path against the page table.
 *
 *  1. Try exact match (`/admin/rbac`).
 *  2. Fall back to glob patterns (containing `*`), ordered by specificity:
 *     - more literal segments wins
 *     - fewer `*` wins
 *
 * Returns `{ page, isPatternMatch: true }` on a hit, `null` otherwise.
 */
export async function matchPage(
  pathname: string
): Promise<PageMatchDTO | null> {
  const pages = await getAllActivePages();

  // 1. Exact match
  const exact = pages.find((p) => p.pathPattern === pathname);
  if (exact) return { page: exact, isPatternMatch: false };

  // 2. Pattern scan, ordered by specificity
  const patterns = pages
    .filter((p) => p.pathPattern.includes('*'))
    .sort(
      (a, b) =>
        scoreSpecificity(b.pathPattern) - scoreSpecificity(a.pathPattern)
    );

  for (const p of patterns) {
    if (matchGlob(p.pathPattern, pathname)) {
      return { page: p, isPatternMatch: true };
    }
  }

  return null;
}

/**
 * Higher score = more specific = tried first.
 *   /admin/courts/*  →  2 literal + 1 wildcard  =  20 - 1 = 19
 *   /admin/courts    →  2 literal + 0 wildcard  =  20 - 0 = 20
 *   /admin/*         →  1 literal + 1 wildcard  =  10 - 1 =  9
 *   /admin/**        →  1 literal + 2 wildcard  =  10 - 2 =  8
 */
export function scoreSpecificity(pattern: string): number {
  const segments = pattern.split('/').filter(Boolean);
  const literal = segments.filter((s) => s !== '*' && s !== '**').length;
  const wildcards = segments.filter((s) => s === '*' || s === '**').length;
  return literal * 10 - wildcards;
}

/**
 * Glob-style match. `*` matches one path segment, `**` matches many.
 * Returns true on a hit.
 */
export function matchGlob(pattern: string, pathname: string): boolean {
  const ps = pattern.split('/').filter(Boolean);
  const xs = pathname.split('/').filter(Boolean);

  let pi = 0;
  let xi = 0;
  while (pi < ps.length) {
    const seg = ps[pi];
    if (seg === '**') {
      // Greedy: consume the rest if we're at the end of the pattern.
      if (pi === ps.length - 1) return true;
      // Otherwise try to match the rest of the pattern at every position.
      for (let j = xi; j <= xs.length; j++) {
        if (matchGlob(ps.slice(pi + 1).join('/'), xs.slice(j).join('/'))) {
          return true;
        }
      }
      return false;
    }
    if (seg === '*') {
      if (xi >= xs.length) return false;
      xi++;
      pi++;
      continue;
    }
    if (xi >= xs.length || seg !== xs[xi]) return false;
    xi++;
    pi++;
  }
  return xi === xs.length;
}

/**
 * Build a `PageNavDTO` map keyed by pathPattern. Useful for the sidebar
 * to look up displayName/requiredPermission without a second DB query.
 */
export async function getPageNavByPath(): Promise<Map<string, PageNavDTO>> {
  const pages = await getAllActivePages();
  const map = new Map<string, PageNavDTO>();
  for (const p of pages) map.set(p.pathPattern, p);
  return map;
}
