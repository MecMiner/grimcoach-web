import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { SERVER_ENV } from '@/lib/env';
import { MainApiError, registerWithMainApi } from '@/lib/main-api';
import { persistSessionFromLogin } from '@/lib/session';
import { AuthRole } from '@/types';

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const institution = typeof body?.institution === 'string' ? body.institution.trim() : '';
    const accountType = body?.accountType === 'specialist' ? 'specialist' : 'parent';
    const inviteCode = typeof body?.inviteCode === 'string' ? body.inviteCode.trim() : '';

    if (name.length < 2) {
      return NextResponse.json(
        { error: 'Informe um nome ou identificação com pelo menos 2 caracteres.' },
        { status: 400 }
      );
    }

    if (!email || !email.includes('@') || !email.split('@')[1]?.includes('.')) {
      return NextResponse.json({ error: 'Informe um endereço de e-mail válido.' }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'A senha precisa ter pelo menos 6 caracteres.' },
        { status: 400 }
      );
    }

    let role: AuthRole = 'parent';
    if (accountType === 'specialist') {
      const expectedCode = SERVER_ENV.specialistInviteCode;
      if (!expectedCode) {
        return NextResponse.json(
          {
            error:
              'O autocadastro de profissionais ainda não foi habilitado neste ambiente (defina SPECIALIST_INVITE_CODE no servidor).',
          },
          { status: 403 }
        );
      }

      if (!inviteCode || !safeCompare(inviteCode, expectedCode)) {
        return NextResponse.json(
          { error: 'Código institucional de profissional inválido.' },
          { status: 403 }
        );
      }

      role = 'specialist';
    }

    const loginData = await registerWithMainApi({
      name,
      email,
      password,
      institution,
      role,
    });

    const sessionUser = await persistSessionFromLogin(loginData, 'main_api');

    return NextResponse.json(
      {
        user: sessionUser,
        redirectTo:
          sessionUser.role === 'specialist' || sessionUser.role === 'admin'
            ? '/especialista'
            : '/app',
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
