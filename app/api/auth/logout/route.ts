import { NextRequest, NextResponse } from 'next/server';
import { logoutFromMainApi } from '@/lib/main-api';
import { assertSameOrigin } from '@/lib/security';
import {
  clearSessionCookies,
  getServerAccessToken,
  getServerRefreshToken,
} from '@/lib/session';

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const [refreshToken, accessToken] = await Promise.all([
    getServerRefreshToken(),
    getServerAccessToken(),
  ]);

  await logoutFromMainApi(refreshToken, accessToken);
  await clearSessionCookies();

  return NextResponse.json({ ok: true });
}
