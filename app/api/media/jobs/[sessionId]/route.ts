import { NextRequest, NextResponse } from 'next/server';
import { getJobStatus, MediaApiError } from '@/lib/media-api';

const SESSION_ID_REGEX = /^sub_[a-zA-Z0-9_-]{4,64}$/;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await context.params;
  const cleanId = (sessionId || '').trim();

  if (!SESSION_ID_REGEX.test(cleanId)) {
    return NextResponse.json({ error: 'Identificador de sessão inválido.' }, { status: 400 });
  }

  try {
    const status = await getJobStatus(cleanId);
    return NextResponse.json(status);
  } catch (err) {
    if (err instanceof MediaApiError) {
      return NextResponse.json({ error: err.detail }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Não foi possível consultar o status do processamento.' },
      { status: 500 }
    );
  }
}
