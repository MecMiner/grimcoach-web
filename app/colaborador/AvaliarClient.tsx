'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  CheckCircle2,
  Trash2,
  KeyRound,
  Layers,
  ArrowLeft,
  Lock,
  Save,
  Info,
  ChevronDown,
  ChevronUp,
  X,
  RefreshCw,
  ThumbsUp,
  Star,
  Eye,
  EyeOff,
  ZoomIn,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  CaptureContractItem,
  getDifficultyDefinition,
  getEmotionDefinition,
} from '@/types';

export interface VolunteerReviewDecision {
  captureId: string;
  approved: boolean;
  rating?: number;
  note?: string;
}

export interface VolunteerBatchActionResult {
  savedIds: string[];
  updatedItems: CaptureContractItem[];
  failed: { captureId: string; error: string }[];
}

interface AvaliarClientProps {
  initialCaptures: CaptureContractItem[];
  accessKey: string;
  onSaveReviewsAction: (
    accessKey: string,
    decisions: VolunteerReviewDecision[]
  ) => Promise<VolunteerBatchActionResult>;
}

interface DraftState {
  approved: boolean;
  rating: number;
  note: string;
}

export function AvaliarClient({
  initialCaptures,
  accessKey,
  onSaveReviewsAction,
}: AvaliarClientProps) {
  const [captures, setCaptures] = useState<CaptureContractItem[]>(initialCaptures);
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [captureToReject, setCaptureToReject] = useState<CaptureContractItem | null>(null);
  const [zoomCapture, setZoomCapture] = useState<CaptureContractItem | null>(null);

  const pendingIds = Object.keys(drafts);
  const hasPendingChanges = pendingIds.length > 0;

  // Aviso antes de sair da página com decisões não salvas
  useEffect(() => {
    if (!hasPendingChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasPendingChanges]);

  const getDraftFor = (capture: CaptureContractItem): DraftState => {
    if (drafts[capture.captureId]) return drafts[capture.captureId];
    return {
      approved: capture.reviewStatus !== 'rejected',
      rating: 5,
      note: '',
    };
  };

  const updateDraft = (capture: CaptureContractItem, patch: Partial<DraftState>) => {
    if (capture.approvedForApp) return;
    const base = getDraftFor(capture);
    setDrafts((prev) => ({
      ...prev,
      [capture.captureId]: { ...base, ...patch },
    }));
  };

  const handleConfirmReject = () => {
    if (!captureToReject) return;
    updateDraft(captureToReject, { approved: false });
    setCaptureToReject(null);
  };

  const handleSaveBatch = async () => {
    if (!hasPendingChanges || isSaving) return;
    setIsSaving(true);
    setFeedback(null);

    const decisions: VolunteerReviewDecision[] = pendingIds.map((captureId) => ({
      captureId,
      approved: drafts[captureId].approved,
      rating: drafts[captureId].rating,
      note: drafts[captureId].note,
    }));

    try {
      const result = await onSaveReviewsAction(accessKey, decisions);

      if (result.updatedItems.length > 0) {
        const updatedMap = new Map(result.updatedItems.map((item) => [item.captureId, item]));
        setCaptures((prev) =>
          prev
            .map((item) => updatedMap.get(item.captureId) || item)
            .filter((item) => item.reviewStatus !== 'rejected')
        );
      }

      // Remove apenas os itens salvos com sucesso do rascunho
      if (result.savedIds.length > 0) {
        setDrafts((prev) => {
          const next = { ...prev };
          for (const id of result.savedIds) {
            delete next[id];
          }
          return next;
        });
      }

      if (result.failed.length > 0 && result.savedIds.length > 0) {
        setFeedback({
          type: 'err',
          text: `${result.savedIds.length} avaliação(ões) salva(s), mas ${result.failed.length} falhou(aram): ${result.failed[0].error}`,
        });
      } else if (result.failed.length > 0) {
        setFeedback({
          type: 'err',
          text: result.failed[0].error || 'Não foi possível salvar suas avaliações.',
        });
      } else {
        setFeedback({
          type: 'ok',
          text: `${result.savedIds.length} avaliação(ões) registrada(s) com sucesso! Obrigado pela colaboração.`,
        });
        setTimeout(() => setFeedback(null), 5000);
      }
    } catch {
      setFeedback({
        type: 'err',
        text: 'Falha na comunicação com o servidor. Suas alterações foram mantidas para nova tentativa.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const maskedKey =
    accessKey.length > 8
      ? `${accessKey.slice(0, 4)}••••${accessKey.slice(-4)}`
      : '••••••••';

  const volunteerApprovedCount = captures.filter(
    (c) => c.reviewStatus === 'volunteer_approved' || c.approvedForApp
  ).length;
  const approvedInAppCount = captures.filter((c) => c.approvedForApp).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Topo */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#4F46E5] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao Login</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] tracking-tight">
            Revisão das Suas Imagens
          </h1>
          <p className="text-xs text-slate-500">
            Autorize quais recortes podem seguir para a auditoria FACS ou descarte qualquer foto que
            preferir não compartilhar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-xl border border-slate-200 shadow-2xs text-xs">
            <KeyRound className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-500 font-medium">Chave:</span>
            <span className="font-mono font-bold text-[#0F172A]">
              {showKey ? accessKey : maskedKey}
            </span>
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
              className="text-slate-400 hover:text-slate-700"
            >
              {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          <button
            type="button"
            onClick={handleSaveBatch}
            disabled={!hasPendingChanges || isSaving}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 ${
              hasPendingChanges
                ? 'bg-[#4F46E5] hover:bg-indigo-700 text-white shadow-indigo-500/25 ring-2 ring-indigo-400/40'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
            }`}
          >
            {isSaving ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Salvando...</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>
                  {hasPendingChanges
                    ? `Confirmar Decisões (${pendingIds.length})`
                    : 'Sem alterações pendentes'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Resumo + Orientações */}
      <div className="rounded-3xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setShowGuide((prev) => !prev)}
          className="w-full p-4 sm:px-6 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-[#4F46E5] flex items-center justify-center">
              <Info className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                Como funciona sua validação
              </h3>
              <p className="text-[11px] text-slate-500">
                Você decide se autoriza ou descarta cada foto; a classificação clínica FACS fica com o
                especialista.
              </p>
            </div>
          </div>
          {showGuide ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showGuide && (
          <div className="px-4 sm:px-6 pb-5 pt-2 border-t border-slate-100 text-xs text-slate-600 grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#F8FAFC]/60">
            <div className="p-3 rounded-2xl bg-white border border-slate-200/80 space-y-1">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <ThumbsUp className="w-3.5 h-3.5 text-[#10B981]" /> 1. Autorizar ou Descartar
              </span>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Clique em &ldquo;Autorizar uso&rdquo; se estiver confortável com o recorte, ou em
                &ldquo;Descartar&rdquo; para removê-lo do dataset.
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-white border border-slate-200/80 space-y-1">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#4F46E5]" /> 2. Classificação Clínica
              </span>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                A emoção e o nível de dificuldade (Nível 1 a 4) exibidos são uma pré-análise da IA e
                serão conferidos pelo especialista FACS.
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-white border border-slate-200/80 space-y-1">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#10B981]" /> 3. Imagens Publicadas
              </span>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Fotos com o selo verde já passaram pela curadoria final e estão bloqueadas para edição.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Barra de Métricas */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3.5 rounded-2xl border border-slate-200 shadow-2xs text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-600">
          <span>
            Total de recortes: <strong className="text-[#0F172A]">{captures.length}</strong>
          </span>
          <span>
            Autorizadas por você:{' '}
            <strong className="text-[#4F46E5]">{volunteerApprovedCount}</strong>
          </span>
          <span>
            Aprovadas no App: <strong className="text-[#10B981]">{approvedInAppCount}</strong>
          </span>
        </div>
        {captures[0]?.participantCode && (
          <span className="font-mono text-[11px] text-slate-500">
            Código anônimo: <strong className="text-[#0F172A]">{captures[0].participantCode}</strong>
          </span>
        )}
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Grid de Recortes */}
      {captures.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {captures.map((capture) => {
            const draft = drafts[capture.captureId];
            const isModified = Boolean(draft);
            const isMarkedReject = draft && !draft.approved;
            const isMarkedApprove = draft && draft.approved;
            const currentRating = draft?.rating ?? 5;
            const currentNote = draft?.note ?? '';
            const emotionDef = getEmotionDefinition(capture.emotionLabel);
            const levelDef = getDifficultyDefinition(capture.difficultyLevel);
            const previewSrc = capture.thumbnailUrl || capture.fileUrl;

            return (
              <div
                key={capture.captureId}
                className={`rounded-3xl border bg-white overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between ${
                  isMarkedReject
                    ? 'border-rose-300 ring-2 ring-rose-500/20 opacity-80'
                    : isModified
                    ? 'border-indigo-400 ring-2 ring-indigo-500/20'
                    : capture.approvedForApp
                    ? 'border-emerald-200 ring-2 ring-emerald-500/10'
                    : 'border-slate-200'
                }`}
              >
                <div className="relative aspect-square w-full bg-slate-900 overflow-hidden group">
                  <Image
                    src={previewSrc}
                    alt={`Recorte facial de ${emotionDef?.label || capture.emotionLabel}`}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />

                  {/* Badge de Status */}
                  {capture.approvedForApp ? (
                    <div className="absolute top-3 left-3 bg-[#10B981] text-white px-2.5 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 shadow-md">
                      <Lock className="w-3 h-3" />
                      <span>Aprovada no App</span>
                    </div>
                  ) : isMarkedReject ? (
                    <div className="absolute top-3 left-3 bg-rose-600 text-white px-2.5 py-1 rounded-full text-[10px] font-bold shadow-md">
                      Marcada para Descarte
                    </div>
                  ) : isMarkedApprove ? (
                    <div className="absolute top-3 left-3 bg-[#4F46E5] text-white px-2.5 py-1 rounded-full text-[10px] font-bold shadow-md">
                      Autorização Pendente de Envio
                    </div>
                  ) : capture.reviewStatus === 'volunteer_approved' ? (
                    <div className="absolute top-3 left-3 bg-indigo-600/90 text-white px-2.5 py-1 rounded-full text-[10px] font-bold shadow-md flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Autorizada por você</span>
                    </div>
                  ) : (
                    <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-xs text-slate-200 px-2.5 py-1 rounded-full text-[10px] font-semibold border border-slate-700">
                      Aguardando sua revisão
                    </div>
                  )}

                  {/* Botão Zoom 512x512 */}
                  <button
                    type="button"
                    onClick={() => setZoomCapture(capture)}
                    title="Ampliar imagem"
                    aria-label="Ampliar imagem"
                    className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white shadow-md flex items-center justify-center transition-all"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>

                {/* Informações somente leitura + Controles do Voluntário */}
                <div className="p-4 space-y-3 bg-white flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-[#0F172A] capitalize">
                        {emotionDef?.label || capture.emotionLabel}
                      </span>
                      <span
                        title={levelDef.description}
                        className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px]"
                      >
                        {levelDef.shortLabel}
                      </span>
                    </div>

                    {!capture.approvedForApp && (
                      <>
                        {/* Estrelas de qualidade percebida */}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] font-bold text-slate-500">
                            Qualidade da foto:
                          </span>
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((starValue) => (
                              <button
                                key={starValue}
                                type="button"
                                onClick={() =>
                                  updateDraft(capture, { approved: true, rating: starValue })
                                }
                                aria-label={`Avaliar com ${starValue} estrelas`}
                                className="p-0.5 transition-transform active:scale-90"
                              >
                                <Star
                                  className={`w-4 h-4 ${
                                    starValue <= currentRating
                                      ? 'text-amber-400 fill-amber-400'
                                      : 'text-slate-300'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Observação opcional */}
                        <input
                          type="text"
                          value={currentNote}
                          maxLength={200}
                          onChange={(e) =>
                            updateDraft(capture, {
                              approved: draft ? draft.approved : true,
                              note: e.target.value,
                            })
                          }
                          placeholder="Observação opcional..."
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder:text-slate-400 outline-none focus:border-[#4F46E5]"
                        />
                      </>
                    )}
                  </div>

                  {/* Botões de Ação */}
                  {capture.approvedForApp ? (
                    <div className="pt-2 border-t border-slate-100 text-[11px] text-[#10B981] font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Publicada após auditoria FACS</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => updateDraft(capture, { approved: true })}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                          isMarkedApprove ||
                          (!draft && capture.reviewStatus === 'volunteer_approved')
                            ? 'bg-[#10B981] text-white shadow-xs'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>Autorizar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCaptureToReject(capture)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                          isMarkedReject
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Descartar</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-16 px-6 text-center space-y-3 bg-white rounded-3xl border border-slate-200">
          <Layers className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-[#0F172A]">Nenhuma imagem encontrada para esta chave</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Verifique se a chave foi digitada corretamente, se o vídeo ainda está na fila de
            processamento ou se todos os recortes já foram descartados.
          </p>
        </div>
      )}

      {/* Modal de Confirmação de Descarte */}
      {captureToReject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-5"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">Descartar esta imagem?</h3>
                  <p className="text-xs text-slate-500">
                    Ao confirmar e salvar, ela será desativada e não entrará no aplicativo.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCaptureToReject(null)}
                aria-label="Fechar"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-[#F8FAFC] border border-slate-200 rounded-2xl flex items-center gap-3.5">
              <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-300 shrink-0">
                <Image
                  src={captureToReject.thumbnailUrl || captureToReject.fileUrl}
                  alt="Miniatura"
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div className="space-y-1 text-xs">
                <div className="font-bold text-[#0F172A] capitalize">
                  Expressão: {getEmotionDefinition(captureToReject.emotionLabel)?.label || captureToReject.emotionLabel}
                </div>
                <div className="text-slate-500">
                  Classificação IA: {getDifficultyDefinition(captureToReject.difficultyLevel).shortLabel}
                </div>
                <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-semibold inline-block border border-amber-200">
                  Aplicado ao clicar em &ldquo;Confirmar Decisões&rdquo;
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCaptureToReject(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-600/25 active:scale-95 transition-all"
              >
                Marcar para Descarte
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Lightbox 512x512 */}
      {zoomCapture && (
        <div
          onClick={() => setZoomCapture(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <div className="text-xs font-bold text-[#0F172A] capitalize">
                {getEmotionDefinition(zoomCapture.emotionLabel)?.label || zoomCapture.emotionLabel} •{' '}
                <span className="text-[#4F46E5]">
                  {getDifficultyDefinition(zoomCapture.difficultyLevel).shortLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setZoomCapture(null)}
                aria-label="Fechar ampliação"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative aspect-square w-full bg-slate-950">
              <Image
                src={zoomCapture.fileUrl}
                alt="Imagem completa 512x512"
                fill
                unoptimized
                className="object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
