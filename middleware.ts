import { auth } from '@/lib/auth';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const path = request.nextUrl.pathname;

  // /admin/** and /staff/** require authentication only.
  // Permission checks are done in server actions/pages.
  // Middleware does NOT query the database.

  if (path.startsWith('/admin') || path.startsWith('/staff')) {
    // Skip redirect for the login pages themselves
    if (path === '/auth/admin/login' || path === '/auth/staff/login') {
      return NextResponse.next();
    }
    if (!session) {
      const loginPath = path.startsWith('/admin')
        ? '/auth/admin/login'
        : '/auth/staff/login';
      return NextResponse.redirect(new URL(loginPath, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/staff/:path*'],
};
