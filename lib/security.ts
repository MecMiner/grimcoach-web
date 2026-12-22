import { NextRequest, NextResponse } from 'next/server';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();
let lastCleanupAt = Date.now();

function cleanupExpiredEntries(now: number): void {
  if (now - lastCleanupAt < 60_000) return;
  lastCleanupAt = now;
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetAt <= now) {
      rateLimitStore.delete(key);
    }
  }
}

export function getClientIp(request: NextRequest): string {
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'unknown';
}

/**
 * Proteção contra CSRF em Route Handlers mutáveis (POST, PATCH, PUT, DELETE):
 * garante que a origem da requisição corresponde ao host da aplicação.
 */
export function assertSameOrigin(request: NextRequest): NextResponse | null {
  const host = (
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    ''
  )
    .split(',')[0]
    ?.trim()
    .toLowerCase();

  if (!host) {
    return NextResponse.json({ error: 'Origem da requisição inválida.' }, { status: 403 });
  }

  const originHeader = request.headers.get('origin')?.trim();
  const refererHeader = request.headers.get('referer')?.trim();
  const sourceUrl = originHeader || refererHeader;

  if (!sourceUrl) {
    // Bloqueia mutações cross-site sem Origin/Referer em produção
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json({ error: 'Cabeçalho de origem ausente.' }, { status: 403 });
    }
    return null;
  }

  try {
    const parsed = new URL(sourceUrl);
    if (parsed.host.toLowerCase() !== host) {
      return NextResponse.json(
        { error: 'Requisição bloqueada por política de mesma origem (CSRF).' },
        { status: 403 }
      );
    }
    return null;
  } catch {
    return NextResponse.json({ error: 'Cabeçalho de origem malformado.' }, { status: 403 });
  }
}

/**
 * Rate limiter em memória (L1) para proteger rotas sensíveis no BFF contra força bruta e abuso.
 */
export function checkRateLimit(
  key: string,
  options: { max: number; windowMs: number }
): NextResponse | null {
  const now = Date.now();
  cleanupExpiredEntries(now);

  const current = rateLimitStore.get(key);
  if (!current || current.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + options.windowMs });
    return null;
  }

  if (current.count >= options.max) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    return NextResponse.json(
      {
        error: 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(retryAfterSec) },
      }
    );
  }

  current.count += 1;
  return null;
}

/**
 * Valida assinatura binária (magic bytes) dos formatos de vídeo aceitos (.mp4, .mov, .webm, .mkv, .avi).
 * Impede envio de arquivos arbitrários renomeados com extensão de vídeo.
 */
export async function hasValidVideoSignature(file: File): Promise<boolean> {
  try {
    const slice = file.slice(0, 16);
    const buf = new Uint8Array(await slice.arrayBuffer());
    if (buf.length < 12) return false;

    // WebM / Matroska (EBML): 1A 45 DF A3
    if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
      return true;
    }

    // MP4 / MOV (ISO Base Media File Format): bytes 4..7 == "ftyp" ou "moov" ou "mdat" ou "wide"
    const boxType = String.fromCharCode(buf[4], buf[5], buf[6], buf[7]);
    if (boxType === 'ftyp' || boxType === 'moov' || boxType === 'mdat' || boxType === 'wide') {
      return true;
    }

    // AVI: "RIFF" (0..3) + "AVI " (8..11)
    const riff = String.fromCharCode(buf[0], buf[1], buf[2], buf[3]);
    const avi = String.fromCharCode(buf[8], buf[9], buf[10], buf[11]);
    if (riff === 'RIFF' && avi === 'AVI ') {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
