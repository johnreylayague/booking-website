import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = getSessionCookie(request);

  // Skip redirect for the login pages themselves
  if (
    pathname === "/auth/admin/login" ||
    pathname === "/auth/staff/login" ||
    pathname === "/auth/login"
  ) {
    return NextResponse.next();
  }

  // Protect /admin/** routes — require admin role
  // Actual role verification happens in admin/layout.tsx (Node runtime)
  if (pathname.startsWith("/admin")) {
    if (!sessionCookie) {
      const loginUrl = new URL("/auth/admin/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Protect /staff/** routes — require staff role
  // Actual role verification happens in staff/layout.tsx (Node runtime)
  if (pathname.startsWith("/staff")) {
    if (!sessionCookie) {
      const loginUrl = new URL("/auth/staff/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Protect /customer/** routes — require session only (any authenticated user)
  // Actual session verification happens in customer/layout.tsx (Node runtime)
  if (pathname.startsWith("/customer")) {
    if (!sessionCookie) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/staff/:path*", "/customer/:path*"],
};
