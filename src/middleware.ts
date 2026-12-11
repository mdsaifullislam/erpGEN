import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/api/v1') || pathname.startsWith('/api/labels')) return NextResponse.next();
  const hasSession = req.cookies.has('erpgen_session');
  const publicPaths = ['/login', '/login/2fa', '/login/2fa-enrol', '/forgot-password', '/reset-password', '/api/auth/forgot', '/api/auth/reset', '/favicon-file', '/site-logo'];
  if (!hasSession && !publicPaths.includes(pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }
  if (hasSession && pathname === '/login') {
    const url = req.nextUrl.clone();
    url.pathname = '/';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|uploads).*)'],
};
