import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { LOGIN_ROUTES } from "@/constants/routes";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = getSessionCookie(request);

  // Inject the pathname as a request header so server layouts can read it
  // via `headers().get('x-pathname')` and run the page-access gate.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  
  // Protect protected prefixes — require session cookie.
  // Permission verification happens in app/(protected)/layout.tsx (Node runtime)
  for (const prefix of Object.keys(LOGIN_ROUTES) as Array<keyof typeof LOGIN_ROUTES>) {
    if (pathname.startsWith(prefix)) {
      if (!sessionCookie) {
        const loginUrl = new URL(LOGIN_ROUTES[prefix], request.url);
        loginUrl.searchParams.set("callbackUrl", pathname);
        return NextResponse.redirect(loginUrl);
      }
      break;
    }
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  // NOTE: Next.js requires matcher strings to be statically parseable — do not
  // interpolate `LOGIN_ROUTES` here. Keep the values in sync manually with
  // `constants/routes.ts`.
  matcher: ["/admin/:path*", "/staff/:path*", "/cashier/:path*", "/cashier", "/customer/:path*", "/auth/:path*"],
};
