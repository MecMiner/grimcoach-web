import {
  CaptureContractItem,
  CaptureListResponse,
  DifficultyLevel,
  MediaHealthResponse,
  ReviewStatus,
  ReviewUpdatePayload,
  VideoSubmissionResponse,
  JobStatusResponse,
} from '@/types';
import { SERVER_ENV } from './env';

export class MediaApiError extends Error {
  status: number;
  detail: string;
  isOffline: boolean;

  constructor(message: string, status: number, isOffline = false) {
    super(message);
    this.name = 'MediaApiError';
    this.status = status;
    this.detail = message;
    this.isOffline = isOffline;
  }
}

function buildMediaHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (SERVER_ENV.mediaApiKey) {
    headers['X-API-Key'] = SERVER_ENV.mediaApiKey;
  }
  return headers;
}

async function parseErrorDetail(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.detail === 'string') return body.detail;
    if (Array.isArray(body?.detail)) {
      return body.detail
        .map((item: { msg?: string; loc?: string[] }) =>
          item?.msg ? `${item.loc?.slice(-1)[0] || 'campo'}: ${item.msg}` : JSON.stringify(item)
        )
        .join('; ');
    }
    if (typeof body?.message === 'string') return body.message;
  } catch {
    // fallback abaixo
  }
  return `Erro na API de mídias (HTTP ${res.status})`;
}

async function mediaFetch<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const { timeoutMs = 15000, headers, ...rest } = options;
  const url = `${SERVER_ENV.mediaApiUrl}${path}`;

  try {
    const res = await fetch(url, {
      ...rest,
      headers: buildMediaHeaders(headers as Record<string, string> | undefined),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      const detail = await parseErrorDetail(res);
      throw new MediaApiError(detail, res.status, res.status === 503);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof MediaApiError) throw err;
    throw new MediaApiError(
      'Serviço de extração de expressões temporariamente indisponível. Tente novamente em instantes.',
      503,
      true
    );
  }
}

export async function checkMediaHealth(): Promise<MediaHealthResponse> {
  return mediaFetch<MediaHealthResponse>('/health', { method: 'GET', timeoutMs: 5000 });
}

export async function submitVideoToMediaApi(formData: FormData): Promise<VideoSubmissionResponse> {
  return mediaFetch<VideoSubmissionResponse>('/api/v1/enviar-video', {
    method: 'POST',
    body: formData,
    timeoutMs: 60000,
  });
}

export async function getJobStatus(sessionId: string): Promise<JobStatusResponse> {
  return mediaFetch<JobStatusResponse>(`/api/v1/jobs/${encodeURIComponent(sessionId)}`, {
    method: 'GET',
    timeoutMs: 10000,
  });
}

export interface ListCapturesParams {
  emotion?: string;
  level?: DifficultyLevel | string;
  intensity?: string;
  review_status?: ReviewStatus | string;
  approved_only?: boolean;
  include_inactive?: boolean;
  session_id?: string;
  access_key?: string;
  limit?: number;
  offset?: number;
}

export async function listCaptures(params: ListCapturesParams = {}): Promise<CaptureListResponse> {
  const search = new URLSearchParams();
  if (params.emotion && params.emotion !== 'todas') search.set('emotion', params.emotion);
  if (params.level && params.level !== 'todos') search.set('level', params.level);
  if (params.intensity) search.set('intensity', params.intensity);
  if (params.review_status && params.review_status !== 'todos') {
    search.set('review_status', params.review_status);
  }
  if (params.approved_only) search.set('approved_only', 'true');
  if (params.include_inactive) search.set('include_inactive', 'true');
  if (params.session_id) search.set('session_id', params.session_id);
  if (params.access_key) search.set('access_key', params.access_key);
  if (typeof params.limit === 'number') search.set('limit', String(params.limit));
  if (typeof params.offset === 'number') search.set('offset', String(params.offset));

  const qs = search.toString();
  return mediaFetch<CaptureListResponse>(`/api/v1/captures${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    timeoutMs: 15000,
  });
}

export async function reviewCapture(
  captureId: string,
  payload: ReviewUpdatePayload
): Promise<CaptureContractItem> {
  return mediaFetch<CaptureContractItem>(
    `/api/v1/captures/${encodeURIComponent(captureId)}/review`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      timeoutMs: 15000,
    }
  );
}
