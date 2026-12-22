import { NextRequest, NextResponse } from 'next/server';
import { getServerSession, isSpecialistRole } from '@/lib/session';
import { listCaptures, MediaApiError } from '@/lib/media-api';

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session || !isSpecialistRole(session.role)) {
    return NextResponse.json(
      { error: 'Acesso restrito a especialistas autenticados.' },
      { status: 403 }
    );
  }

  const sp = request.nextUrl.searchParams;
  const limitRaw = Number(sp.get('limit') || '48');
  const offsetRaw = Number(sp.get('offset') || '0');

  try {
    const data = await listCaptures({
      emotion: sp.get('emotion') || undefined,
      level: sp.get('level') || undefined,
      review_status: sp.get('review_status') || undefined,
      approved_only: sp.get('approved_only') === 'true',
      include_inactive: sp.get('include_inactive') === 'true',
      session_id: sp.get('session_id') || undefined,
      limit: Number.isFinite(limitRaw) ? Math.max(1, Math.min(200, limitRaw)) : 48,
      offset: Number.isFinite(offsetRaw) ? Math.max(0, offsetRaw) : 0,
    });
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof MediaApiError) {
      return NextResponse.json({ error: err.detail }, { status: err.status });
    }
    return NextResponse.json({ error: 'Falha ao carregar capturas.' }, { status: 500 });
  }
}
