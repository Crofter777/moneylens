
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Since we are bypassing authentication, all routes should be accessible.
  // The root page will handle the redirect to the dashboard.
  // This middleware now simply allows all requests to pass through.

  // --- Handle Root Path ---
  // Let the client-side logic in `src/app/page.tsx` handle the redirect.
  if (pathname === '/') {
    return NextResponse.next();
  }

  // Allow all other requests to proceed without authentication checks.
  return NextResponse.next();
}

// See "Matching Paths" below to learn more
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - icons/ (PWA icons)
     * - manifest.json (PWA manifest)
     * - sw.js (Service Worker file)
     * - workbox-* (Workbox files)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|icons/|manifest.json|sw.js|workbox-).*)',
  ],
}
