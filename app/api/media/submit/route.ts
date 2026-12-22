import { NextRequest, NextResponse } from 'next/server';
import { ALL_EMOTIONS, PARTICIPANT_AGE_GROUPS } from '@/types';
import { MediaApiError, submitVideoToMediaApi } from '@/lib/media-api';
import {
  assertSameOrigin,
  checkRateLimit,
  getClientIp,
  hasValidVideoSignature,
} from '@/lib/security';

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.avi', '.mkv']);
const VALID_EMOTIONS = new Set(ALL_EMOTIONS.map((e) => e.id));
const VALID_AGE_GROUPS = new Set(PARTICIPANT_AGE_GROUPS.map((g) => g.value));

function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const rateErr = checkRateLimit(`media-submit:${ip}`, {
    max: 12,
    windowMs: 60 * 60 * 1000,
  });
  if (rateErr) return rateErr;

  try {
    const incoming = await request.formData();

    const video = incoming.get('video');
    const selectedEmotionRaw = String(incoming.get('selected_emotion') || '').trim().toLowerCase();
    const selectedEmotion = selectedEmotionRaw === 'supresa' ? 'surpresa' : selectedEmotionRaw;
    const email = String(incoming.get('email') || '').trim().toLowerCase();
    const consentVersion = String(incoming.get('consent_version') || 'v1.0-2026').trim();
    const consentSigned = String(incoming.get('consent_signed') || 'false').trim().toLowerCase();
    const ageGroupRaw = String(incoming.get('participant_age_group') || 'unknown').trim().toLowerCase();
    const targetUsageRaw = String(incoming.get('target_usage') || 'game_phases').trim();

    if (!(video instanceof File) || video.size === 0) {
      return NextResponse.json(
        { error: 'É necessário enviar um arquivo de vídeo válido.' },
        { status: 400 }
      );
    }

    if (video.size > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        { error: 'O vídeo excede o limite máximo de 50 MB.' },
        { status: 413 }
      );
    }

    const ext = getFileExtension(video.name || 'gravacao.webm');
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: 'Formato de vídeo não suportado. Use MP4, WebM, MOV, AVI ou MKV.' },
        { status: 400 }
      );
    }

    const validSignature = await hasValidVideoSignature(video);
    if (!validSignature) {
      return NextResponse.json(
        { error: 'O arquivo enviado não corresponde a um vídeo válido.' },
        { status: 400 }
      );
    }

    if (!VALID_EMOTIONS.has(selectedEmotion as (typeof ALL_EMOTIONS)[number]['id'])) {
      return NextResponse.json({ error: 'Emoção selecionada inválida.' }, { status: 400 });
    }

    if (!email || !email.includes('@') || !email.split('@')[1]?.includes('.') || email.length > 160) {
      return NextResponse.json({ error: 'Informe um endereço de e-mail válido.' }, { status: 400 });
    }

    if (consentSigned !== 'true') {
      return NextResponse.json(
        { error: 'O aceite do termo de consentimento é obrigatório.' },
        { status: 400 }
      );
    }

    const ageGroup = VALID_AGE_GROUPS.has(
      ageGroupRaw as (typeof PARTICIPANT_AGE_GROUPS)[number]['value']
    )
      ? ageGroupRaw
      : 'unknown';

    const outbound = new FormData();
    outbound.append('video', video, `expressao_${selectedEmotion}${ext}`);
    outbound.append('selected_emotion', selectedEmotion);
    outbound.append('email', email);
    outbound.append('consent_version', consentVersion);
    outbound.append('consent_signed', 'true');
    outbound.append('participant_age_group', ageGroup);
    outbound.append('target_usage', targetUsageRaw || 'game_phases');

    const result = await submitVideoToMediaApi(outbound);
    return NextResponse.json(result, { status: 202 });
  } catch (err) {
    if (err instanceof MediaApiError) {
      return NextResponse.json({ error: err.detail }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Falha ao enviar o vídeo para processamento.' },
      { status: 500 }
    );
  }
}
