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
} as const;
