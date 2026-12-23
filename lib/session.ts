import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { AuthLoginResponse, AuthRole, WebSessionUser } from '@/types';
import { SERVER_ENV } from './env';

export const SESSION_COOKIE_NAME = 'gc_session';
export const ACCESS_TOKEN_COOKIE_NAME = 'gc_access_token';
export const REFRESH_TOKEN_COOKIE_NAME = 'gc_refresh_token';

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', SERVER_ENV.sessionSecret)
    .update(payloadB64)
    .digest('base64url');
}

export function encodeSessionToken(user: WebSessionUser): string {
  const payloadB64 = Buffer.from(JSON.stringify(user), 'utf8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function decodeSessionToken(token: string | undefined): WebSessionUser | null {
  if (!token || !token.includes('.')) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  let expectedSig: string;
  try {
    expectedSig = signPayload(payloadB64);
  } catch {
    return null;
  }

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as WebSessionUser;
    if (!parsed || !parsed.id || !parsed.email || !parsed.role) return null;

    const now = Date.now();
    // Expiração absoluta obrigatória
    if (typeof parsed.expiresAt !== 'number' || now > parsed.expiresAt) return null;

    // Exige metadados de inatividade (invalida automaticamente cookies antigos pré-v1.8.0)
    if (
      typeof parsed.lastActivityAt !== 'number' ||
      typeof parsed.idleTimeoutMs !== 'number' ||
      parsed.idleTimeoutMs <= 0
    ) {
      return null;
    }

    // Expiração por inatividade (idle timeout)
    if (now - parsed.lastActivityAt > parsed.idleTimeoutMs) return null;

    return parsed;
  } catch {
    return null;
  }
}

export function buildCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: SERVER_ENV.isProduction,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export async function persistSessionFromLogin(
  loginData: AuthLoginResponse
): Promise<WebSessionUser> {
  const privileged = isSpecialistRole(loginData.guardian.role);
  const roleMaxAge = privileged
    ? SERVER_ENV.sessionMaxAgePrivilegedSeconds
    : SERVER_ENV.sessionMaxAgeParentSeconds;
  const roleIdleSeconds = privileged
    ? SERVER_ENV.sessionIdleTimeoutPrivilegedSeconds
    : SERVER_ENV.sessionIdleTimeoutParentSeconds;

  const backendTtl =
    typeof loginData.expiresInSeconds === 'number' && loginData.expiresInSeconds > 0
      ? loginData.expiresInSeconds
      : roleMaxAge;

  const absoluteMaxAge = Math.max(300, Math.min(roleMaxAge, backendTtl));
  const idleTimeoutSeconds = Math.max(300, Math.min(absoluteMaxAge, roleIdleSeconds));
  const now = Date.now();

  const sessionUser: WebSessionUser = {
    id: loginData.guardian.id,
    name: loginData.guardian.name,
    email: loginData.guardian.email,
    role: loginData.guardian.role,
    institution: loginData.guardian.institution,
    linkedProfiles: loginData.linkedProfiles || [],
    authSource: 'main_api',
    issuedAt: now,
    lastActivityAt: now,
    idleTimeoutMs: idleTimeoutSeconds * 1000,
    expiresAt: now + absoluteMaxAge * 1000,
  };

  const cookieStore = await cookies();
  // Cookie gc_session usa o menor prazo entre inatividade e teto absoluto (renovado pelo proxy.ts durante atividade)
  cookieStore.set(
    SESSION_COOKIE_NAME,
    encodeSessionToken(sessionUser),
    buildCookieOptions(idleTimeoutSeconds)
  );
  cookieStore.set(ACCESS_TOKEN_COOKIE_NAME, loginData.accessToken, buildCookieOptions(absoluteMaxAge));

  // Contas privilegiadas (specialist/admin) não persistem refresh token no navegador
  if (!privileged && loginData.refreshToken) {
    cookieStore.set(
      REFRESH_TOKEN_COOKIE_NAME,
      loginData.refreshToken,
      buildCookieOptions(Math.min(60 * 60 * 24 * 7, Math.max(absoluteMaxAge, 60 * 60 * 24 * 7)))
    );
  } else {
    cookieStore.set(REFRESH_TOKEN_COOKIE_NAME, '', buildCookieOptions(0));
  }

  return sessionUser;
}

export async function getServerSession(): Promise<WebSessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return decodeSessionToken(raw);
}

export async function getServerAccessToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(ACCESS_TOKEN_COOKIE_NAME)?.value || null;
}

export async function getServerRefreshToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(REFRESH_TOKEN_COOKIE_NAME)?.value || null;
}

export async function touchServerSessionActivity(): Promise<WebSessionUser | null> {
  const current = await getServerSession();
  if (!current) return null;

  const now = Date.now();
  if (now - current.lastActivityAt < 60_000) {
    return current;
  }

  const updated: WebSessionUser = {
    ...current,
    lastActivityAt: now,
  };

  const remainingMs = Math.min(updated.idleTimeoutMs, updated.expiresAt - now);
  if (remainingMs <= 0) {
    await clearSessionCookies();
    return null;
  }

  const remainingSeconds = Math.max(1, Math.floor(remainingMs / 1000));
  const cookieStore = await cookies();
  cookieStore.set(
    SESSION_COOKIE_NAME,
    encodeSessionToken(updated),
    buildCookieOptions(remainingSeconds)
  );
  return updated;
}

export async function updateServerSessionUser(
  updates: Partial<Pick<WebSessionUser, 'name' | 'institution'>>
): Promise<WebSessionUser | null> {
  const current = await getServerSession();
  if (!current) return null;

  const now = Date.now();
  const updated: WebSessionUser = {
    ...current,
    name: updates.name?.trim() || current.name,
    institution: updates.institution !== undefined ? updates.institution.trim() : current.institution,
    lastActivityAt: now,
  };

  const remainingMs = Math.min(updated.idleTimeoutMs, updated.expiresAt - now);
  const remainingSeconds = Math.max(60, Math.floor(remainingMs / 1000));
  const cookieStore = await cookies();
  cookieStore.set(
    SESSION_COOKIE_NAME,
    encodeSessionToken(updated),
    buildCookieOptions(remainingSeconds)
  );
  return updated;
}

export async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  const expiredOpts = {
    httpOnly: true,
    secure: SERVER_ENV.isProduction,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
  };
  cookieStore.set(SESSION_COOKIE_NAME, '', expiredOpts);
  cookieStore.set(ACCESS_TOKEN_COOKIE_NAME, '', expiredOpts);
  cookieStore.set(REFRESH_TOKEN_COOKIE_NAME, '', expiredOpts);
}

export function isSpecialistRole(role: AuthRole | string | undefined): boolean {
  return role === 'specialist' || role === 'admin';
}

export function isAdminRole(role: AuthRole | string | undefined): boolean {
  return role === 'admin';
}
