import { NextRequest, NextResponse } from 'next/server';
import { MainApiError, updateProfilePhase10InMainApi } from '@/lib/main-api';
import { assertSameOrigin } from '@/lib/security';
import { getServerAccessToken, getServerSession, isSpecialistRole } from '@/lib/session';

const PROFILE_ID_REGEX = /^[a-zA-Z0-9_-]{4,80}$/;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ profileId: string }> }
) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const session = await getServerSession();
  const accessToken = await getServerAccessToken();

  if (!session || !accessToken || !isSpecialistRole(session.role)) {
    return NextResponse.json(
      { error: 'Apenas especialistas podem alterar o desbloqueio da Fase 10.' },
      { status: 403 }
    );
  }

  const { profileId } = await context.params;
  const cleanId = (profileId || '').trim();
  if (!PROFILE_ID_REGEX.test(cleanId)) {
    return NextResponse.json({ error: 'Identificador de perfil inválido.' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (typeof body?.unlockedByServer !== 'boolean') {
    return NextResponse.json(
      { error: 'Campo "unlockedByServer" (boolean) é obrigatório.' },
      { status: 400 }
    );
  }

  try {
    const profile = await updateProfilePhase10InMainApi(
      accessToken,
      cleanId,
      body.unlockedByServer
    );
    return NextResponse.json({ profile });
  } catch (err) {
    if (err instanceof MainApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Não foi possível atualizar a liberação da Fase 10.' },
      { status: 500 }
    );
  }
}
