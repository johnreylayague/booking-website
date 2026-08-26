import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Inject the pathname as a request header so server layouts can read it
  // via `headers().get('x-pathname')` and run the page-access gate.
  // Auth enforcement (cookie check + redirect) lives in app/(protected)/layout.tsx
  // via `requirePageAccess`, not here. Doing it in proxy caused fetch POSTs to
  // receive a 307 and throw instead of letting server actions return proper
  // UNAUTHORIZED/FORBIDDEN results.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  // NOTE: Next.js requires matcher strings to be statically parseable — do not
  // interpolate `LOGIN_ROUTES` here. Keep the values in sync manually with
  // `constants/routes.ts`.
  matcher: [
    '/admin/:path*',
    '/staff/:path*',
    '/cashier/:path*',
    '/cashier',
    '/customer/:path*',
    '/auth/:path*',
  ],
};
