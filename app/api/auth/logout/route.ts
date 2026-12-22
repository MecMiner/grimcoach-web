import { NextResponse } from 'next/server';
import { logoutFromMainApi } from '@/lib/main-api';
import {
  clearSessionCookies,
  getServerAccessToken,
  getServerRefreshToken,
} from '@/lib/session';

export async function POST() {
  const [refreshToken, accessToken] = await Promise.all([
    getServerRefreshToken(),
    getServerAccessToken(),
  ]);

  await logoutFromMainApi(refreshToken, accessToken);
  await clearSessionCookies();

  return NextResponse.json({ ok: true });
}
