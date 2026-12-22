import { NextRequest, NextResponse } from 'next/server';
import {
  listProfileAssessmentsFromMainApi,
  listProfileSessionsFromMainApi,
  MainApiError,
} from '@/lib/main-api';
import { getServerAccessToken, getServerSession } from '@/lib/session';

const PROFILE_ID_REGEX = /^[a-zA-Z0-9_-]{4,80}$/;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ profileId: string }> }
) {
  const session = await getServerSession();
  const accessToken = await getServerAccessToken();

  if (!session || !accessToken) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const { profileId } = await context.params;
  const cleanId = (profileId || '').trim();
  if (!PROFILE_ID_REGEX.test(cleanId)) {
    return NextResponse.json({ error: 'Identificador de perfil inválido.' }, { status: 400 });
  }

  if (session.authSource === 'dev_local') {
    return NextResponse.json({ assessments: [], sessions: [] });
  }

  try {
    const [assessments, sessions] = await Promise.all([
      listProfileAssessmentsFromMainApi(accessToken, cleanId),
      listProfileSessionsFromMainApi(accessToken, cleanId, 50),
    ]);
    return NextResponse.json({ profileId: cleanId, assessments, sessions });
  } catch (err) {
    if (err instanceof MainApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Não foi possível carregar os dados clínicos deste participante.' },
      { status: 500 }
    );
  }
}
