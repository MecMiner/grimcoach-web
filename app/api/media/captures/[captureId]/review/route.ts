import { NextRequest, NextResponse } from 'next/server';
import { getServerSession, isSpecialistRole } from '@/lib/session';
import { MediaApiError, reviewCapture } from '@/lib/media-api';
import { assertSameOrigin } from '@/lib/security';
import {
  ALL_EMOTIONS,
  DIFFICULTY_LEVELS,
  TARGET_USAGE_OPTIONS,
  CanonicalEmotion,
  DifficultyLevel,
  TargetUsage,
} from '@/types';

const CAPTURE_ID_REGEX = /^[a-zA-Z0-9_-]{3,80}$/;
const VALID_EMOTIONS = new Set<string>(ALL_EMOTIONS.map((e) => e.id));
const VALID_LEVELS = new Set<string>(DIFFICULTY_LEVELS.map((d) => d.level));
const VALID_USAGES = new Set<string>(TARGET_USAGE_OPTIONS.map((u) => u.value));

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ captureId: string }> }
) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const session = await getServerSession();
  if (!session || !isSpecialistRole(session.role)) {
    return NextResponse.json(
      { error: 'Apenas especialistas autenticados podem realizar auditoria FACS.' },
      { status: 403 }
    );
  }

  const { captureId } = await context.params;
  const cleanId = (captureId || '').trim();
  if (!CAPTURE_ID_REGEX.test(cleanId)) {
    return NextResponse.json({ error: 'ID da captura inválido.' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body.approved !== 'boolean') {
    return NextResponse.json(
      { error: 'Campo "approved" (boolean) é obrigatório.' },
      { status: 400 }
    );
  }

  const validatedEmotion =
    typeof body.validated_emotion === 'string' && VALID_EMOTIONS.has(body.validated_emotion)
      ? (body.validated_emotion as CanonicalEmotion)
      : undefined;

  const validatedLevel =
    typeof body.validated_level === 'string' && VALID_LEVELS.has(body.validated_level)
      ? (body.validated_level as DifficultyLevel)
      : undefined;

  const targetUsage = Array.isArray(body.target_usage)
    ? (body.target_usage.filter(
        (u: unknown) => typeof u === 'string' && VALID_USAGES.has(u)
      ) as TargetUsage[])
    : undefined;

  try {
    const updated = await reviewCapture(cleanId, {
      reviewer_role: 'specialist',
      approved: body.approved,
      reviewer_name: session.name,
      note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : undefined,
      validated_emotion: validatedEmotion,
      validated_level: validatedLevel,
      target_usage: targetUsage && targetUsage.length > 0 ? targetUsage : undefined,
      active: typeof body.active === 'boolean' ? body.active : undefined,
    });

    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof MediaApiError) {
      return NextResponse.json({ error: err.detail }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro ao salvar revisão da captura.' }, { status: 500 });
  }
}
