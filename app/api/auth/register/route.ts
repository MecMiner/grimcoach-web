import { NextRequest, NextResponse } from 'next/server';
import { MainApiError, registerFamilyInMainApi } from '@/lib/main-api';
import { assertSameOrigin, checkRateLimit, getClientIp } from '@/lib/security';
import { persistSessionFromLogin } from '@/lib/session';

/**
 * Cadastro público: cria EXCLUSIVAMENTE contas de família (role: "parent").
 * Contas de especialista só podem ser criadas por um administrador autenticado via /api/admin/specialists.
 */
export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const rateErr = checkRateLimit(`register:${ip}`, {
    max: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (rateErr) return rateErr;

  try {
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const acceptedTerms = body?.acceptedTerms === true;

    if (!acceptedTerms) {
      return NextResponse.json(
        { error: 'É necessário aceitar os Termos de Uso e Privacidade para criar sua conta.' },
        { status: 400 }
      );
    }

    if (name.length < 2 || name.length > 120) {
      return NextResponse.json(
        { error: 'Informe seu nome (entre 2 e 120 caracteres).' },
        { status: 400 }
      );
    }

    if (!email || !email.includes('@') || !email.split('@')[1]?.includes('.') || email.length > 160) {
      return NextResponse.json({ error: 'Informe um endereço de e-mail válido.' }, { status: 400 });
    }

    if (password.length < 8 || password.length > 200) {
      return NextResponse.json(
        { error: 'A senha precisa ter pelo menos 8 caracteres.' },
        { status: 400 }
      );
    }

    const loginData = await registerFamilyInMainApi({ name, email, password });
    const sessionUser = await persistSessionFromLogin(loginData);

    return NextResponse.json(
      {
        user: sessionUser,
        redirectTo: '/app',
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof MainApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Não foi possível criar a conta no momento.' },
      { status: 500 }
    );
  }
}
