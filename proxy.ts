import { NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE_NAME = 'gc_session';

interface MinimalSessionPayload {
  role?: string;
  expiresAt?: number;
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function verifySignedCookie(rawCookie: string): Promise<MinimalSessionPayload | null> {
  const parts = rawCookie.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) {
    try {
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
      const expectedSig = uint8ArrayToBase64Url(new Uint8Array(sigBuf));

      if (expectedSig.length !== providedSig.length) return null;
      let diff = 0;
      for (let i = 0; i < expectedSig.length; i += 1) {
        diff |= expectedSig.charCodeAt(i) ^ providedSig.charCodeAt(i);
      }
      if (diff !== 0) return null;
    } catch {
      return null;
    }
  } else if (process.env.NODE_ENV === 'production') {
    return null;
  }

  try {
    const decoded = new TextDecoder().decode(base64UrlToUint8Array(payloadB64));
    const parsed = JSON.parse(decoded) as MinimalSessionPayload;
    if (!parsed?.role || typeof parsed.expiresAt !== 'number' || Date.now() > parsed.expiresAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const rawCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const pathname = request.nextUrl.pathname;

  const session = rawCookie ? await verifySignedCookie(rawCookie) : null;

  if (!session) {
    const loginUrl = new URL('/login', request.url);
    const fullNext = `${pathname}${request.nextUrl.search || ''}`;
    loginUrl.searchParams.set('next', fullNext);
    const response = NextResponse.redirect(loginUrl);
    if (rawCookie) {
      response.cookies.delete(SESSION_COOKIE_NAME);
    }
    return response;
  }

  // Controle de acesso por papel já na borda (além da validação no Server Component)
  if (pathname.startsWith('/admin') && session.role !== 'admin') {
    return NextResponse.redirect(new URL('/app', request.url));
  }

  if (
    pathname.startsWith('/especialista') &&
    session.role !== 'specialist' &&
    session.role !== 'admin'
  ) {
    return NextResponse.redirect(new URL('/app', request.url));
  }

  const response = NextResponse.next();
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return response;
}

export const config = {
  matcher: ['/app/:path*', '/especialista/:path*', '/admin/:path*'],
};
