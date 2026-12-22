import crypto from 'node:crypto';
import {
  AuthLoginResponse,
  AuthRole,
  ChildProfileData,
  ClinicalAssessmentResult,
  LinkedChildProfile,
  SessionSummaryItem,
} from '@/types';
import { SERVER_ENV } from './env';

export class MainApiError extends Error {
  status: number;
  code?: string;
  isOffline: boolean;

  constructor(message: string, status: number, isOffline = false, code?: string) {
    super(message);
    this.name = 'MainApiError';
    this.status = status;
    this.isOffline = isOffline;
    this.code = code;
  }
}

async function parseMainApiError(res: Response, fallback: string): Promise<MainApiError> {
  let message = fallback;
  let code: string | undefined;
  try {
    const body = await res.json();
    if (typeof body?.message === 'string') message = body.message;
    else if (typeof body?.error === 'string') message = body.error;
    else if (typeof body?.detail === 'string') message = body.detail;
    if (typeof body?.code === 'string') code = body.code;
  } catch {
    // mantém fallback
  }
  return new MainApiError(message, res.status, res.status >= 500, code);
}

async function mainApiFetch<T>(
  path: string,
  options: RequestInit & { accessToken?: string; internalKey?: boolean; timeoutMs?: number } = {}
): Promise<T> {
  const { accessToken, internalKey = false, timeoutMs = 12000, headers, ...rest } = options;
  const mergedHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((headers as Record<string, string>) || {}),
  };

  if (accessToken) {
    mergedHeaders.Authorization = `Bearer ${accessToken}`;
  }
  if (internalKey && SERVER_ENV.mainApiKey) {
    mergedHeaders['X-API-Key'] = SERVER_ENV.mainApiKey;
  }

  try {
    const res = await fetch(`${SERVER_ENV.mainApiUrl}${path}`, {
      ...rest,
      headers: mergedHeaders,
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      throw await parseMainApiError(res, `Erro na API principal (HTTP ${res.status}).`);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof MainApiError) throw err;
    throw new MainApiError(
      'Não foi possível conectar ao servidor principal (grimcoach-api). Verifique se ele está online.',
      503,
      true,
      'MAIN_API_OFFLINE'
    );
  }
}

function buildWebDeviceInfo(seed: string) {
  return {
    platform: 'web' as const,
    appVersion: '0.1.0',
    deviceId: `web-${crypto.createHash('sha256').update(seed).digest('hex').slice(0, 12)}`,
  };
}

export async function loginWithMainApi(
  email: string,
  password: string
): Promise<{ data: AuthLoginResponse; source: 'main_api' | 'dev_local' }> {
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const data = await mainApiFetch<AuthLoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: normalizedEmail,
        password,
        deviceInfo: buildWebDeviceInfo(normalizedEmail),
      }),
    });

    if (!data?.accessToken || !data?.guardian?.role) {
      throw new MainApiError('Resposta de autenticação inesperada do servidor.', 502);
    }

    return { data, source: 'main_api' };
  } catch (err) {
    if (err instanceof MainApiError && !err.isOffline) {
      throw err;
    }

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

    if (err instanceof MainApiError) throw err;
    throw new MainApiError('Falha ao conectar ao servidor de autenticação.', 503, true);
  }
}

export async function registerWithMainApi(input: {
  name: string;
  email: string;
  password: string;
  institution?: string;
  role?: AuthRole;
}): Promise<AuthLoginResponse> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const isPrivileged = input.role === 'specialist' || input.role === 'admin';

  return mainApiFetch<AuthLoginResponse>('/api/auth/register', {
    method: 'POST',
    internalKey: isPrivileged,
    body: JSON.stringify({
      name: input.name.trim(),
      email: normalizedEmail,
      password: input.password,
      institution: input.institution?.trim() || '',
      role: input.role || 'parent',
      deviceInfo: buildWebDeviceInfo(normalizedEmail),
    }),
  });
}

export async function refreshWithMainApi(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}> {
  return mainApiFetch('/api/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}

export async function logoutFromMainApi(
  refreshToken?: string | null,
  accessToken?: string | null
): Promise<void> {
  if (!refreshToken && !accessToken) return;
  try {
    await mainApiFetch('/api/auth/logout', {
      method: 'POST',
      accessToken: accessToken || undefined,
      body: JSON.stringify({ refreshToken: refreshToken || undefined }),
      timeoutMs: 5000,
    });
  } catch {
    // limpeza de cookies locais deve ocorrer mesmo se a API estiver indisponível
  }
}

export async function updateMeInMainApi(
  accessToken: string,
  updates: { name?: string; institution?: string }
): Promise<{ guardian: { id: string; name: string; email: string; role: AuthRole; institution?: string } }> {
  return mainApiFetch('/api/auth/me', {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(updates),
  });
}

// ==========================================
// PERFIS ANÔNIMOS, PRÉ/PÓS-TESTE E SESSÕES
// ==========================================

export async function listProfilesFromMainApi(accessToken: string): Promise<ChildProfileData[]> {
  const res = await mainApiFetch<{ profiles: ChildProfileData[] }>('/api/profiles', {
    method: 'GET',
    accessToken,
  });
  return res.profiles || [];
}

export async function createProfileInMainApi(
  accessToken: string,
  input: { nickname: string; avatarIcon?: string }
): Promise<ChildProfileData> {
  // Estudo anônimo: salva o apelido/código também em `name` para nunca coletar nome civil real
  const alias = input.nickname.trim();
  return mainApiFetch<ChildProfileData>('/api/profiles', {
    method: 'POST',
    accessToken,
    body: JSON.stringify({
      name: alias,
      nickname: alias,
      avatarIcon: input.avatarIcon || '🦁',
    }),
  });
}

export async function linkProfileByCodeInMainApi(
  accessToken: string,
  accessCode: string
): Promise<{ linked: boolean; summary: LinkedChildProfile; profile: ChildProfileData }> {
  return mainApiFetch('/api/profiles/link', {
    method: 'POST',
    accessToken,
    body: JSON.stringify({ accessCode: accessCode.trim().toUpperCase() }),
  });
}

export async function updateProfilePhase10InMainApi(
  accessToken: string,
  profileId: string,
  unlockedByServer: boolean
): Promise<ChildProfileData> {
  return mainApiFetch<ChildProfileData>(`/api/profiles/${encodeURIComponent(profileId)}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify({ phase10UnlockedByServer: unlockedByServer }),
  });
}

export async function listProfileAssessmentsFromMainApi(
  accessToken: string,
  profileId: string
): Promise<ClinicalAssessmentResult[]> {
  const res = await mainApiFetch<{ profileId: string; items: ClinicalAssessmentResult[] }>(
    `/api/profiles/${encodeURIComponent(profileId)}/assessments`,
    { method: 'GET', accessToken }
  );
  return res.items || [];
}

export async function listProfileSessionsFromMainApi(
  accessToken: string,
  profileId: string,
  limit = 50
): Promise<SessionSummaryItem[]> {
  const res = await mainApiFetch<{ profileId: string; items: SessionSummaryItem[] }>(
    `/api/profiles/${encodeURIComponent(profileId)}/sessions?limit=${limit}`,
    { method: 'GET', accessToken }
  );
  return res.items || [];
}
