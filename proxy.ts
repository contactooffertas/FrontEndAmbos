import { NextResponse, type NextRequest } from 'next/server';
import { isIP } from 'node:net';

// Per-instance safety net. Keep static assets out of the proxy.
const visitors = new Map<string, { tokens: number; at: number }>();

export function proxy(request: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (request.url.length > 8192) return new NextResponse(null, { status: 414, headers });
  if (process.env.VERCEL !== '1') return NextResponse.next();
  const ip = (request.headers.get('x-vercel-forwarded-for') ||
    request.headers.get('x-forwarded-for') || '').split(',').pop()?.trim();
  if (!ip || !isIP(ip)) return NextResponse.next();
  const now = Date.now();
  let state = visitors.get(ip);
  if (!state) {
    if (visitors.size >= 8192) {
      const oldest = visitors.keys().next().value;
      if (oldest !== undefined) visitors.delete(oldest);
    }
    state = { tokens: 240, at: now };
    visitors.set(ip, state);
  }
  state.tokens = Math.min(240, state.tokens + Math.max(0, now - state.at) / 125);
  state.at = now;
  if (state.tokens < 1) {
    return new NextResponse('Demasiadas solicitudes. Volvé a intentar en unos segundos.', {
      status: 429, headers: { ...headers, 'Retry-After': '10' },
    });
  }
  state.tokens--;
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static/|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|webp|svg|ico|woff2|avif)$).*)'],
};
