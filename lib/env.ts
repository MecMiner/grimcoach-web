// Configuração centralizada server-only (nunca importar em Client Components)

export const SERVER_ENV = {
  /** URL base da grimcoach-media-api (Python / Py-Feat) */
  get mediaApiUrl(): string {
    const defaultUrl =
      process.env.NODE_ENV === 'production'
        ? 'https://api.grimcoach.com.br'
        : 'http://localhost:8000';
    return (
      process.env.MEDIA_API_URL ||
      process.env.BACKEND_INTERNAL_API ||
      defaultUrl
    ).replace(/\/+$/, '');
  },

  /** Chave X-API-Key enviada server-side para a grimcoach-media-api */
  get mediaApiKey(): string {
    return (process.env.MEDIA_API_KEY || '').trim();
  },

  /** URL base da grimcoach-api (Node — Auth, Perfis, Progresso, Manifest) */
  get mainApiUrl(): string {
    return (process.env.MAIN_API_URL || 'http://localhost:3333').replace(/\/+$/, '');
  },

  /** Chave interna X-API-Key para chamadas privilegiadas na grimcoach-api (ex.: criar conta specialist) */
  get mainApiKey(): string {
    return (process.env.MAIN_API_KEY || process.env.INTERNAL_API_KEY || '').trim();
  },

  /** Código de convite institucional exigido no cadastro público de Profissional/Especialista */
  get specialistInviteCode(): string {
    return (process.env.SPECIALIST_INVITE_CODE || '').trim();
  },

  /** Segredo HMAC-SHA256 para assinar o cookie de sessão do portal Web */
  get sessionSecret(): string {
    const configured = process.env.SESSION_SECRET?.trim();
    if (configured && configured.length >= 16) {
      return configured;
    }
    if (process.env.NODE_ENV === 'production') {
      console.warn(
        '[GrimCoach Security] SESSION_SECRET não configurada ou muito curta em produção. Defina uma chave aleatória de >= 32 caracteres.'
      );
    }
    return 'grimcoach-web-dev-fallback-secret-change-me-in-prod';
  },

  /** Permite login local de homologação apenas fora de produção quando explicitamente habilitado */
  get isDevAuthEnabled(): boolean {
    if (process.env.NODE_ENV === 'production') return false;
    return process.env.ENABLE_DEV_AUTH === 'true';
  },

  get devSpecialistEmail(): string {
    return (process.env.DEV_SPECIALIST_EMAIL || 'especialista@grimcoach.local').trim().toLowerCase();
  },

  get devSpecialistPassword(): string {
    return process.env.DEV_SPECIALIST_PASSWORD || 'grimcoach-dev';
  },

  get isProduction(): boolean {
    return process.env.NODE_ENV === 'production';
  },
} as const;
