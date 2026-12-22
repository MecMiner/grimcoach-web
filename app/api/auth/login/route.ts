import { NextRequest, NextResponse } from 'next/server';
import { loginWithMainApi, MainApiError } from '@/lib/main-api';
import { persistSessionFromLogin } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !email.includes('@') || !password) {
      return NextResponse.json(
        { error: 'Por favor, informe um e-mail válido e sua senha.' },
        { status: 400 }
      );
    }

    const { data, source } = await loginWithMainApi(email, password);
    const sessionUser = await persistSessionFromLogin(data, source);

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
