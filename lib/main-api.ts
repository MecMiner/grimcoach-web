import crypto from 'node:crypto';
import { AuthLoginResponse } from '@/types';
import { SERVER_ENV } from './env';

export class MainApiError extends Error {
  status: number;
  isOffline: boolean;

  constructor(message: string, status: number, isOffline = false) {
    super(message);
    this.name = 'MainApiError';
    this.status = status;
    this.isOffline = isOffline;
  }
}

export async function loginWithMainApi(
  email: string,
  password: string,
  deviceId?: string
): Promise<{ data: AuthLoginResponse; source: 'main_api' | 'dev_local' }> {
  const normalizedEmail = email.trim().toLowerCase();
  const webDeviceId = deviceId || `web-${crypto.createHash('sha256').update(normalizedEmail).digest('hex').slice(0, 12)}`;

  try {
    const res = await fetch(`${SERVER_ENV.mainApiUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        email: normalizedEmail,
        password,
        deviceInfo: {
          platform: 'web',
          appVersion: '0.1.0',
          deviceId: webDeviceId,
        },
      }),
    });

    if (!res.ok) {
      let message = 'E-mail ou senha inválidos.';
      try {
        const errBody = await res.json();
        if (typeof errBody?.message === 'string') message = errBody.message;
        else if (typeof errBody?.error === 'string') message = errBody.error;
        else if (typeof errBody?.detail === 'string') message = errBody.detail;
      } catch {
        // mantém mensagem padrão
      }
      throw new MainApiError(message, res.status, res.status >= 500);
    }

    const data = (await res.json()) as AuthLoginResponse;
    if (!data?.accessToken || !data?.guardian?.role) {
      throw new MainApiError('Resposta de autenticação inesperada do servidor.', 502);
    }

    return { data, source: 'main_api' };
  } catch (err) {
    if (err instanceof MainApiError && !err.isOffline) {
      throw err;
    }

    // Fallback estritamente controlado para ambiente de desenvolvimento local
    if (
      SERVER_ENV.isDevAuthEnabled &&
      normalizedEmail === SERVER_ENV.devSpecialistEmail &&
      password === SERVER_ENV.devSpecialistPassword
    ) {
      return {
        source: 'dev_local',
        data: {
          accessToken: `dev-access-${crypto.randomBytes(12).toString('hex')}`,
          refreshToken: `dev-refresh-${crypto.randomBytes(12).toString('hex')}`,
          expiresInSeconds: 60 * 60 * 8,
          guardian: {
            id: 'dev_specialist_01',
            name: 'Especialista FACS (Dev)',
            email: normalizedEmail,
            role: 'specialist',
            institution: 'GrimCoach • Ambiente Local',
          },
          linkedProfiles: [],
        },
      };
    }

    if (err instanceof MainApiError) {
      throw err;
    }

    throw new MainApiError(
      'Não foi possível conectar ao servidor de autenticação (grimcoach-api). Verifique se a API Principal está online.',
      503,
      true
    );
  }
}

export async function refreshWithMainApi(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}> {
  const res = await fetch(`${SERVER_ENV.mainApiUrl}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({ refreshToken }),
  });

  if (!res.ok) {
    throw new MainApiError('Sessão expirada. Faça login novamente.', res.status);
  }

  return (await res.json()) as {
    accessToken: string;
    refreshToken: string;
    expiresInSeconds: number;
  };
}
