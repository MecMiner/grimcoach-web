import crypto from 'node:crypto';

// Configuração centralizada server-only (nunca importar em Client Components)

// Segredo efêmero gerado apenas uma vez por processo em desenvolvimento se SESSION_SECRET não for definida
let ephemeralDevSecret: string | null = null;

function getEphemeralDevSecret(): string {
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}

function parseBoundedSeconds(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(num)));
}

export const SERVER_ENV = {
  get isProduction(): boolean {
    return process.env.NODE_ENV === 'production';
  },

  /** URL base da grimcoach-media-api (Python / Py-Feat) */
  get mediaApiUrl(): string {
    const fallback =
      process.env.NODE_ENV === 'production'
        ? 'https://api.grimcoach.com.br'
        : 'http://localhost:8000';
    return (
      process.env.MEDIA_API_URL ||
      process.env.BACKEND_INTERNAL_API ||
      fallback
    ).replace(/\/+$/, '');
  },

  /** Chave X-API-Key enviada server-side para a grimcoach-media-api */
  get mediaApiKey(): string {
    return (process.env.MEDIA_API_KEY || '').trim();
  },

  /** URL base da grimcoach-api (Node — Auth, Perfis, Progresso, Manifest) */
  get mainApiUrl(): string {
    const fallback =
      process.env.NODE_ENV === 'production'
        ? 'https://grimcoach-api.vercel.app'
        : 'http://localhost:3333';
    return (process.env.MAIN_API_URL || fallback).replace(/\/+$/, '');
  },

  /** Segredo HMAC-SHA256 para assinar o cookie HttpOnly de sessão (fail-closed em produção) */
  get sessionSecret(): string {
    const configured = process.env.SESSION_SECRET?.trim();
    if (configured && configured.length >= 32) {
      return configured;
    }
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'SESSION_SECRET não configurada ou com menos de 32 caracteres em produção.'
      );
    }
    return configured && configured.length >= 16 ? configured : getEphemeralDevSecret();
  },

  /** Tempo máximo absoluto da sessão web para specialist/admin (padrão: 4h) */
  get sessionMaxAgePrivilegedSeconds(): number {
    return parseBoundedSeconds(process.env.SESSION_MAX_AGE_PRIVILEGED_SECONDS, 4 * 60 * 60, 300, 12 * 60 * 60);
  },

  /** Tempo máximo de inatividade da sessão web para specialist/admin (padrão: 30min) */
  get sessionIdleTimeoutPrivilegedSeconds(): number {
    return parseBoundedSeconds(process.env.SESSION_IDLE_TIMEOUT_PRIVILEGED_SECONDS, 30 * 60, 300, 4 * 60 * 60);
  },

  /** Tempo máximo absoluto da sessão web para contas família/parent (padrão: 12h) */
  get sessionMaxAgeParentSeconds(): number {
    return parseBoundedSeconds(process.env.SESSION_MAX_AGE_PARENT_SECONDS, 12 * 60 * 60, 300, 24 * 60 * 60);
  },

  /** Tempo máximo de inatividade da sessão web para contas família/parent (padrão: 2h) */
  get sessionIdleTimeoutParentSeconds(): number {
    return parseBoundedSeconds(process.env.SESSION_IDLE_TIMEOUT_PARENT_SECONDS, 2 * 60 * 60, 300, 12 * 60 * 60);
  },
} as const;
