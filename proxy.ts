import { NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE_NAME = 'gc_session';
const ACCESS_TOKEN_COOKIE_NAME = 'gc_access_token';
const REFRESH_TOKEN_COOKIE_NAME = 'gc_refresh_token';
const ACTIVITY_REFRESH_THROTTLE_MS = 60_000; // Re-assina o cookie no máximo 1x por minuto durante uso ativo

interface SessionCookiePayload {
  role?: string;
  expiresAt?: number;
  lastActivityAt?: number;
  idleTimeoutMs?: number;
  [key: string]: unknown;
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

async function signPayloadEdge(payloadB64: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  return uint8ArrayToBase64Url(new Uint8Array(sigBuf));
}

async function verifySignedCookie(
  rawCookie: string,
  secret: string | undefined
): Promise<SessionCookiePayload | null> {
  const parts = rawCookie.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  if (secret && secret.length >= 16) {
    try {
      const expectedSig = await signPayloadEdge(payloadB64, secret);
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
    const parsed = JSON.parse(decoded) as SessionCookiePayload;
    const now = Date.now();

    if (!parsed?.role || typeof parsed.expiresAt !== 'number' || now > parsed.expiresAt) {
      return null;
    }

    // Exige controle de inatividade (invalida sessões antigas pré-v1.8.0 automaticamente)
    if (
      typeof parsed.lastActivityAt !== 'number' ||
      typeof parsed.idleTimeoutMs !== 'number' ||
      parsed.idleTimeoutMs <= 0
    ) {
      return null;
    }

    if (now - parsed.lastActivityAt > parsed.idleTimeoutMs) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

function clearAuthCookiesOnResponse(response: NextResponse) {
  const expiredOpts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
  };
  response.cookies.set(SESSION_COOKIE_NAME, '', expiredOpts);
  response.cookies.set(ACCESS_TOKEN_COOKIE_NAME, '', expiredOpts);
  response.cookies.set(REFRESH_TOKEN_COOKIE_NAME, '', expiredOpts);
}

export async function proxy(request: NextRequest) {
  const rawCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const pathname = request.nextUrl.pathname;
  const isApiRoute = pathname.startsWith('/api/');
  const secret = process.env.SESSION_SECRET?.trim();

  const session = rawCookie ? await verifySignedCookie(rawCookie, secret) : null;

  if (!session) {
    if (isApiRoute) {
      const response = NextResponse.json(
        { error: 'Sessão expirada. Faça login novamente.', code: 'SESSION_EXPIRED' },
        { status: 401 }
      );
      clearAuthCookiesOnResponse(response);
      return response;
    }

    const loginUrl = new URL('/login', request.url);
    const fullNext = `${pathname}${request.nextUrl.search || ''}`;
    loginUrl.searchParams.set('next', fullNext);
    if (rawCookie) {
      loginUrl.searchParams.set('expired', '1');
    }
    const response = NextResponse.redirect(loginUrl);
    if (rawCookie) {
      clearAuthCookiesOnResponse(response);
    }
    return response;
  }

  // Controle de acesso por papel já na borda (além da validação no Server Component / Route Handler)
  if ((pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) && session.role !== 'admin') {
    if (isApiRoute) {
      return NextResponse.json({ error: 'Acesso restrito ao administrador.' }, { status: 403 });
    }
    return NextResponse.redirect(new URL('/app', request.url));
  }

  if (
    (pathname.startsWith('/especialista') || pathname.startsWith('/api/media/captures')) &&
    session.role !== 'specialist' &&
    session.role !== 'admin'
  ) {
    if (isApiRoute) {
      return NextResponse.json({ error: 'Acesso restrito a especialistas autenticados.' }, { status: 403 });
    }
    return NextResponse.redirect(new URL('/app', request.url));
  }

  const response = NextResponse.next();
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');

  // Janela deslizante de inatividade: atualiza lastActivityAt sem nunca ultrapassar expiresAt
  const now = Date.now();
  if (
    secret &&
    secret.length >= 16 &&
    typeof session.lastActivityAt === 'number' &&
    typeof session.idleTimeoutMs === 'number' &&
    typeof session.expiresAt === 'number' &&
    now - session.lastActivityAt >= ACTIVITY_REFRESH_THROTTLE_MS
  ) {
    try {
      const refreshedPayload: SessionCookiePayload = {
        ...session,
        lastActivityAt: now,
      };
      const payloadBytes = new TextEncoder().encode(JSON.stringify(refreshedPayload));
      const payloadB64 = uint8ArrayToBase64Url(payloadBytes);
      const sig = await signPayloadEdge(payloadB64, secret);
      const remainingSeconds = Math.max(
        1,
        Math.floor(Math.min(session.idleTimeoutMs, session.expiresAt - now) / 1000)
      );

      response.cookies.set(SESSION_COOKIE_NAME, `${payloadB64}.${sig}`, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: remainingSeconds,
      });
    } catch {
      // Se falhar re-assinatura, mantém o cookie atual válido até o próximo request
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/app/:path*',
    '/especialista/:path*',
    '/admin/:path*',
    '/api/media/captures/:path*',
    '/api/profiles/:path*',
    '/api/admin/:path*',
  ],
};
