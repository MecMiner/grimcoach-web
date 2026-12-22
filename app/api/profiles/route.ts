import { NextRequest, NextResponse } from 'next/server';
import {
  createProfileInMainApi,
  listProfilesFromMainApi,
  MainApiError,
} from '@/lib/main-api';
import { getServerAccessToken, getServerSession } from '@/lib/session';

export async function GET() {
  const session = await getServerSession();
  const accessToken = await getServerAccessToken();

  if (!session || !accessToken) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  if (session.authSource === 'dev_local') {
    return NextResponse.json({ profiles: [], devMode: true });
  }

  try {
    const profiles = await listProfilesFromMainApi(accessToken);
    return NextResponse.json({ profiles });
  } catch (err) {
    if (err instanceof MainApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Falha ao carregar perfis anônimos.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  const accessToken = await getServerAccessToken();

  if (!session || !accessToken) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  if (session.authSource === 'dev_local') {
    return NextResponse.json(
      { error: 'Faça login com uma conta real da grimcoach-api para criar perfis no banco.' },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const nickname = typeof body?.nickname === 'string' ? body.nickname.trim() : '';
  const avatarIcon = typeof body?.avatarIcon === 'string' ? body.avatarIcon.trim() : '🦁';

  if (nickname.length < 2 || nickname.length > 40) {
    return NextResponse.json(
      { error: 'Informe um apelido ou código identificador (entre 2 e 40 caracteres).' },
      { status: 400 }
    );
  }

  try {
    const profile = await createProfileInMainApi(accessToken, { nickname, avatarIcon });
    return NextResponse.json({ profile }, { status: 201 });
  } catch (err) {
    if (err instanceof MainApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Não foi possível criar o perfil.' }, { status: 500 });
  }
}
