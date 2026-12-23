import { NextRequest, NextResponse } from 'next/server';
import {
  clearSessionCookies,
  getServerAccessToken,
  getServerRefreshToken,
  getServerSession,
  isSpecialistRole,
  persistSessionFromLogin,
  touchServerSessionActivity,
  updateServerSessionUser,
} from '@/lib/session';
import { MainApiError, refreshWithMainApi, updateMeInMainApi } from '@/lib/main-api';
import { assertSameOrigin } from '@/lib/security';

export async function GET() {
  const user = await touchServerSessionActivity();
  if (!user) {
    return NextResponse.json({ user: null, code: 'SESSION_EXPIRED' }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const current = await getServerSession();
  if (!current) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : undefined;
  const institution = typeof body?.institution === 'string' ? body.institution.trim() : undefined;

  if (name !== undefined && (name.length < 2 || name.length > 120)) {
    return NextResponse.json({ error: 'Informe um nome válido.' }, { status: 400 });
  }

  const accessToken = await getServerAccessToken();
  if (accessToken) {
    try {
      await updateMeInMainApi(accessToken, { name, institution });
    } catch (err) {
      if (err instanceof MainApiError && !err.isOffline) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
    }
  }

  const updated = await updateServerSessionUser({ name, institution });
  return NextResponse.json({ user: updated });
}

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const current = await getServerSession();
  const refreshToken = await getServerRefreshToken();

  if (!current || isSpecialistRole(current.role) || !refreshToken) {
    await clearSessionCookies();
    return NextResponse.json(
      { error: 'Sessão expirada. Faça login novamente.' },
      { status: 401 }
    );
  }

  try {
    const refreshed = await refreshWithMainApi(refreshToken);
    const updatedUser = await persistSessionFromLogin({
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      expiresInSeconds: refreshed.expiresInSeconds,
      guardian: {
        id: current.id,
        name: current.name,
        email: current.email,
        role: current.role,
        institution: current.institution,
      },
      linkedProfiles: current.linkedProfiles,
    });
    return NextResponse.json({ user: updatedUser });
  } catch {
    await clearSessionCookies();
    return NextResponse.json({ error: 'Sessão expirada. Faça login novamente.' }, { status: 401 });
  }
}
