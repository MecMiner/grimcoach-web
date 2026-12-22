import Link from 'next/link';
import { AlertTriangle, WifiOff } from 'lucide-react';
import Logo from '@/components/Logo';
import { listCaptures, MediaApiError, reviewCapture } from '@/lib/media-api';
import { CaptureContractItem } from '@/types';
import {
  AvaliarClient,
  VolunteerBatchActionResult,
  VolunteerReviewDecision,
} from './AvaliarClient';

export const dynamic = 'force-dynamic';

async function getCapturesByAccessKey(accessKey: string): Promise<{
  items: CaptureContractItem[];
  error: string | null;
}> {
  try {
    const res = await listCaptures({
      access_key: accessKey,
      include_inactive: false,
      limit: 100,
      offset: 0,
    });
    return { items: res.items, error: null };
  } catch (err) {
    if (err instanceof MediaApiError) {
      return { items: [], error: err.detail };
    }
    return {
      items: [],
      error: 'Não foi possível carregar suas imagens no momento. Tente novamente em instantes.',
    };
  }
}

/**
 * Server Action protegida contra IDOR:
 * 1. Recarrega server-side a lista de capturas vinculadas à `accessKey` informada.
 * 2. Permite atualizar SOMENTE `captureId`s pertencentes àquela `accessKey` e ainda não travados pelo especialista.
 * 3. Força `reviewer_role: "volunteer"` (sem alteração de emoção ou nível, restritos ao especialista).
 */
async function saveVolunteerReviewsAction(
  accessKey: string,
  decisions: VolunteerReviewDecision[]
): Promise<VolunteerBatchActionResult> {
  'use server';

  const cleanKey = (accessKey || '').trim();
  if (!cleanKey || !Array.isArray(decisions) || decisions.length === 0) {
    return {
      savedIds: [],
      updatedItems: [],
      failed: [{ captureId: '', error: 'Nenhuma avaliação válida foi enviada.' }],
    };
  }

  let authorizedMap: Map<string, CaptureContractItem>;
  try {
    const owned = await listCaptures({
      access_key: cleanKey,
      include_inactive: true,
      limit: 200,
      offset: 0,
    });
    authorizedMap = new Map(owned.items.map((item) => [item.captureId, item]));
  } catch (err) {
    const message =
      err instanceof MediaApiError
        ? err.detail
        : 'Falha ao validar a chave de acesso no servidor.';
    return {
      savedIds: [],
      updatedItems: [],
      failed: [{ captureId: '', error: message }],
    };
  }

  const savedIds: string[] = [];
  const updatedItems: CaptureContractItem[] = [];
  const failed: { captureId: string; error: string }[] = [];

  for (const decision of decisions) {
    const ownedCapture = authorizedMap.get(decision.captureId);
    if (!ownedCapture) {
      failed.push({
        captureId: decision.captureId,
        error: 'Imagem não pertence a esta chave de acesso.',
      });
      continue;
    }

    if (ownedCapture.approvedForApp) {
      failed.push({
        captureId: decision.captureId,
        error: 'Imagem já aprovada pelo especialista e bloqueada para edição.',
      });
      continue;
    }

    const safeRating =
      typeof decision.rating === 'number' && decision.rating >= 1 && decision.rating <= 5
        ? Math.round(decision.rating)
        : undefined;

    try {
      const updated = await reviewCapture(decision.captureId, {
        reviewer_role: 'volunteer',
        approved: Boolean(decision.approved),
        rating: safeRating,
        note: typeof decision.note === 'string' ? decision.note.trim().slice(0, 400) : undefined,
        active: Boolean(decision.approved),
      });
      savedIds.push(decision.captureId);
      updatedItems.push(updated);
    } catch (err) {
      failed.push({
        captureId: decision.captureId,
        error: err instanceof MediaApiError ? err.detail : 'Erro ao gravar avaliação.',
      });
    }
  }

  return { savedIds, updatedItems, failed };
}

export default async function ColaboradorPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;
  const rawKey = resolvedParams.chave;
  const accessKey = typeof rawKey === 'string' ? rawKey.trim() : '';

  const loadResult = accessKey ? await getCapturesByAccessKey(accessKey) : null;

  return (
    <main className="min-h-screen bg-[#F8FAFC]">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Logo />
          <span className="text-xs font-bold text-slate-400">Validação do Colaborador</span>
        </div>
      </header>

      {!accessKey ? (
        <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-[#0F172A]">Chave de Acesso Ausente</h2>
          <p className="text-xs text-slate-500 max-w-sm">
            Informe a chave de acesso recebida no seu e-mail após o envio do vídeo para revisar e
            autorizar suas fotos.
          </p>
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-xl bg-[#4F46E5] text-white text-xs font-bold hover:bg-indigo-700 transition-all shadow-md"
          >
            Inserir Chave de Acesso
          </Link>
        </div>
      ) : loadResult?.error ? (
        <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200">
            <WifiOff className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-[#0F172A]">Não foi possível carregar suas fotos</h2>
          <p className="text-xs text-slate-500 max-w-md">{loadResult.error}</p>
          <div className="flex items-center gap-3">
            <Link
              href={`/colaborador?chave=${encodeURIComponent(accessKey)}`}
              className="px-5 py-2.5 rounded-xl bg-[#4F46E5] text-white text-xs font-bold hover:bg-indigo-700 transition-all shadow-md"
            >
              Tentar Novamente
            </Link>
            <Link
              href="/login"
              className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-all"
            >
              Voltar ao Login
            </Link>
          </div>
        </div>
      ) : (
        <AvaliarClient
          initialCaptures={loadResult?.items || []}
          accessKey={accessKey}
          onSaveReviewsAction={saveVolunteerReviewsAction}
        />
      )}
    </main>
  );
}
