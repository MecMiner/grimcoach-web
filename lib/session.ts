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
    if (typeof parsed.expiresAt !== 'number' || Date.now() > parsed.expiresAt) return null;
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
  const maxAge = Math.max(300, Math.min(60 * 60 * 24 * 7, loginData.expiresInSeconds || 86400));
  const sessionUser: WebSessionUser = {
    id: loginData.guardian.id,
    name: loginData.guardian.name,
    email: loginData.guardian.email,
    role: loginData.guardian.role,
    institution: loginData.guardian.institution,
    linkedProfiles: loginData.linkedProfiles || [],
    authSource: 'main_api',
    expiresAt: Date.now() + maxAge * 1000,
  };

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, encodeSessionToken(sessionUser), buildCookieOptions(maxAge));
  cookieStore.set(ACCESS_TOKEN_COOKIE_NAME, loginData.accessToken, buildCookieOptions(maxAge));

  if (loginData.refreshToken) {
    cookieStore.set(
      REFRESH_TOKEN_COOKIE_NAME,
      loginData.refreshToken,
      buildCookieOptions(Math.max(maxAge, 60 * 60 * 24 * 14))
    );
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

export async function updateServerSessionUser(
  updates: Partial<Pick<WebSessionUser, 'name' | 'institution'>>
): Promise<WebSessionUser | null> {
  const current = await getServerSession();
  if (!current) return null;

  const updated: WebSessionUser = {
    ...current,
    name: updates.name?.trim() || current.name,
    institution: updates.institution !== undefined ? updates.institution.trim() : current.institution,
  };

  const remainingSeconds = Math.max(60, Math.floor((updated.expiresAt - Date.now()) / 1000));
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
