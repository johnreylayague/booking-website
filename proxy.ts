import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = getSessionCookie(request);

  // Inject the pathname as a request header so server layouts can read it
  // via `headers().get('x-pathname')` and run the page-access gate.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  // Skip redirect for the login pages themselves
  if (
    pathname === "/auth/admin/login" ||
    pathname === "/auth/staff/login" ||
    pathname === "/auth/login"
  ) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Protect /admin/** routes — require session cookie
  // Permission verification happens in app/(protected)/layout.tsx (Node runtime)
  if (pathname.startsWith("/admin")) {
    if (!sessionCookie) {
      const loginUrl = new URL("/auth/admin/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Protect /staff/** routes — require session cookie
  if (pathname.startsWith("/staff")) {
    if (!sessionCookie) {
      const loginUrl = new URL("/auth/staff/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Protect /customer/** routes — require session only
  if (pathname.startsWith("/customer")) {
    if (!sessionCookie) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/admin/:path*", "/staff/:path*", "/customer/:path*"],
};

