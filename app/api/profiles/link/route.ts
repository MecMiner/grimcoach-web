import { NextRequest, NextResponse } from 'next/server';
import { linkProfileByCodeInMainApi, MainApiError } from '@/lib/main-api';
import { getServerAccessToken, getServerSession } from '@/lib/session';

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  const accessToken = await getServerAccessToken();

  if (!session || !accessToken) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  if (session.authSource === 'dev_local') {
    return NextResponse.json(
      { error: 'Faça login com uma conta real da grimcoach-api para vincular códigos GRIM-XXXX.' },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const accessCode = typeof body?.accessCode === 'string' ? body.accessCode.trim().toUpperCase() : '';

  if (!/^GRIM-[A-Z0-9]{4,8}$/.test(accessCode)) {
    return NextResponse.json(
      { error: 'Informe um código válido no formato GRIM-XXXX (ex.: GRIM-4821).' },
      { status: 400 }
    );
  }

  try {
    const result = await linkProfileByCodeInMainApi(accessToken, accessCode);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof MainApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Não foi possível vincular o código.' }, { status: 500 });
  }
}
