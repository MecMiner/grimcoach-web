import { NextRequest, NextResponse } from 'next/server';
import { loginWithMainApi, MainApiError } from '@/lib/main-api';
import { assertSameOrigin, checkRateLimit, getClientIp } from '@/lib/security';
import { persistSessionFromLogin } from '@/lib/session';

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !email.includes('@') || !password || password.length > 200) {
      return NextResponse.json(
        { error: 'Por favor, informe um e-mail válido e sua senha.' },
        { status: 400 }
      );
    }

    const ip = getClientIp(request);
    const rateErr = checkRateLimit(`login:${ip}:${email}`, {
      max: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (rateErr) return rateErr;

    const data = await loginWithMainApi(email, password);
    const sessionUser = await persistSessionFromLogin(data);

    return NextResponse.json({
      user: sessionUser,
      redirectTo:
        sessionUser.role === 'specialist' || sessionUser.role === 'admin'
          ? '/especialista'
          : '/app',
    });
  } catch (err) {
    if (err instanceof MainApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Não foi possível realizar o login no momento.' },
      { status: 500 }
    );
  }
}
