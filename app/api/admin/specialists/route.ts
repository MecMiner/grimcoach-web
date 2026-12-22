import { NextRequest, NextResponse } from 'next/server';
import { createSpecialistAsAdminInMainApi, MainApiError } from '@/lib/main-api';
import { assertSameOrigin, checkRateLimit, getClientIp } from '@/lib/security';
import { getServerAccessToken, getServerSession, isAdminRole } from '@/lib/session';

/**
 * Rota administrativa exclusiva do usuário absoluto (role === "admin").
 * Cria contas de especialista na grimcoach-api sem alterar a sessão do administrador atual.
 */
export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const session = await getServerSession();
  const accessToken = await getServerAccessToken();

  if (!session || !accessToken || !isAdminRole(session.role)) {
    return NextResponse.json(
      { error: 'Acesso negado. Apenas o administrador pode criar contas de especialistas.' },
      { status: 403 }
    );
  }

  const ip = getClientIp(request);
  const rateErr = checkRateLimit(`admin-create-spec:${session.id}:${ip}`, {
    max: 25,
    windowMs: 60 * 60 * 1000,
  });
  if (rateErr) return rateErr;

  try {
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const institution = typeof body?.institution === 'string' ? body.institution.trim() : '';

    if (name.length < 2 || name.length > 120) {
      return NextResponse.json(
        { error: 'Informe o nome do especialista (entre 2 e 120 caracteres).' },
        { status: 400 }
      );
    }

    if (!email || !email.includes('@') || !email.split('@')[1]?.includes('.')) {
      return NextResponse.json({ error: 'Informe um e-mail válido.' }, { status: 400 });
    }

    if (password.length < 8 || password.length > 200) {
      return NextResponse.json(
        { error: 'A senha inicial deve ter pelo menos 8 caracteres.' },
        { status: 400 }
      );
    }

    const result = await createSpecialistAsAdminInMainApi(accessToken, {
      name,
      email,
      password,
      institution,
      role: 'specialist',
    });

    return NextResponse.json(
      {
        created: true,
        specialist: result.guardian,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof MainApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Não foi possível criar a conta do especialista.' },
      { status: 500 }
    );
  }
}
