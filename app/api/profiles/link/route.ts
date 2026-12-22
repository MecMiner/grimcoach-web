import { NextRequest, NextResponse } from 'next/server';
import { linkProfileByCodeInMainApi, MainApiError } from '@/lib/main-api';
import { assertSameOrigin, checkRateLimit, getClientIp } from '@/lib/security';
import { getServerAccessToken, getServerSession } from '@/lib/session';

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const session = await getServerSession();
  const accessToken = await getServerAccessToken();

  if (!session || !accessToken) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  // Proteção contra força bruta / enumeração de códigos GRIM-XXXX
  const ip = getClientIp(request);
  const rateErr = checkRateLimit(`link-profile:${session.id}:${ip}`, {
    max: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (rateErr) return rateErr;

  const body = await request.json().catch(() => null);
  const accessCode = typeof body?.accessCode === 'string' ? body.accessCode.trim().toUpperCase() : '';

  if (!/^GRIM-[A-Z0-9]{4,8}$/.test(accessCode)) {
    return NextResponse.json(
      { error: 'Informe um código válido no formato GRIM-XXXX.' },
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
