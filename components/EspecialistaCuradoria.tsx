'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Trash2,
  Filter,
  Save,
  Info,
  X,
  RefreshCw,
  Award,
  ZoomIn,
  AlertCircle,
  Activity,
  ChevronLeft,
  ChevronRight,
  Cpu,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ALL_EMOTIONS,
  CanonicalEmotion,
  CaptureContractItem,
  CaptureListResponse,
  DIFFICULTY_LEVELS,
  DifficultyLevel,
  MediaHealthResponse,
  ReviewStatus,
  TARGET_USAGE_OPTIONS,
  TargetUsage,
  getAgeGroupLabel,
  getDifficultyDefinition,
  getEmotionDefinition,
} from '@/types';

interface SpecialistDraft {
  approved: boolean;
  emotionLabel: CanonicalEmotion;
  difficultyLevel: DifficultyLevel;
  targetUsage: TargetUsage[];
  note: string;
  active: boolean;
}

interface EspecialistaCuradoriaProps {
  initialData: CaptureListResponse | null;
  initialError?: string | null;
  mediaHealth?: MediaHealthResponse | null;
}

const PAGE_LIMIT = 24;

const REVIEW_STATUS_BADGES: Record<ReviewStatus, { label: string; className: string }> = {
  pending: {
    label: 'Pendente',
    className: 'bg-slate-900/80 text-slate-100 border border-slate-700',
  },
  volunteer_approved: {
    label: 'Autorizada p/ Voluntário',
    className: 'bg-indigo-600/90 text-white',
  },
  approved: {
    label: 'Aprovada no App',
    className: 'bg-[#10B981] text-white',
  },
  rejected: {
    label: 'Rejeitada',
    className: 'bg-rose-600 text-white',
  },
};

export default function EspecialistaCuradoria({
  initialData,
  initialError = null,
  mediaHealth = null,
}: EspecialistaCuradoriaProps) {
  const router = useRouter();
  const [captures, setCaptures] = useState<CaptureContractItem[]>(initialData?.items || []);
  const [total, setTotal] = useState<number>(initialData?.total || 0);
  const [offset, setOffset] = useState<number>(initialData?.offset || 0);

  const [filterEmotion, setFilterEmotion] = useState<string>('todas');
  const [filterLevel, setFilterLevel] = useState<string>('todos');
  const [filterReviewStatus, setFilterReviewStatus] = useState<string>('todos');

  const [drafts, setDrafts] = useState<Record<string, SpecialistDraft>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    initialError ? { type: 'err', text: initialError } : null
  );

  const [captureToDeactivate, setCaptureToDeactivate] = useState<CaptureContractItem | null>(null);
  const [inspectCapture, setInspectCapture] = useState<CaptureContractItem | null>(null);

  const modifiedIds = Object.keys(drafts);
  const hasPendingChanges = modifiedIds.length > 0;

  useEffect(() => {
    if (!hasPendingChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasPendingChanges]);

  const fetchCaptures = useCallback(
    async (opts?: {
      emotion?: string;
      level?: string;
      reviewStatus?: string;
      nextOffset?: number;
    }) => {
      const emotion = opts?.emotion ?? filterEmotion;
      const level = opts?.level ?? filterLevel;
      const reviewStatus = opts?.reviewStatus ?? filterReviewStatus;
      const nextOffset = opts?.nextOffset ?? offset;

      setIsLoading(true);
      setFeedback(null);

      try {
        const sp = new URLSearchParams();
        sp.set('limit', String(PAGE_LIMIT));
        sp.set('offset', String(nextOffset));
        if (emotion !== 'todas') sp.set('emotion', emotion);
        if (level !== 'todos') sp.set('level', level);
        if (reviewStatus !== 'todos') sp.set('review_status', reviewStatus);

        const res = await fetch(`/api/media/captures?${sp.toString()}`, { cache: 'no-store' });
        if (res.status === 401) {
          router.replace('/login?next=/especialista&expired=1');
          router.refresh();
          return;
        }
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || 'Não foi possível carregar os recortes faciais.');
        }

        const typed = data as CaptureListResponse;
        setCaptures(typed.items);
        setTotal(typed.total);
        setOffset(typed.offset);
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Erro ao buscar capturas.',
        });
      } finally {
        setIsLoading(false);
      }
    },
    [filterEmotion, filterLevel, filterReviewStatus, offset, router]
  );

  const getEffective = (item: CaptureContractItem): SpecialistDraft => {
    if (drafts[item.captureId]) return drafts[item.captureId];
    return {
      approved: item.approvedForApp,
      emotionLabel: (getEmotionDefinition(item.emotionLabel)?.id || 'alegria') as CanonicalEmotion,
      difficultyLevel: item.difficultyLevel,
      targetUsage: item.targetUsage?.length ? item.targetUsage : ['game_phases'],
      note: '',
      active: item.reviewStatus !== 'rejected',
    };
  };

  const updateDraft = (item: CaptureContractItem, patch: Partial<SpecialistDraft>) => {
    const base = getEffective(item);
    setDrafts((prev) => ({
      ...prev,
      [item.captureId]: { ...base, ...patch },
    }));
  };

  const toggleTargetUsage = (item: CaptureContractItem, usage: TargetUsage) => {
    const current = getEffective(item).targetUsage;
    const exists = current.includes(usage);
    const next = exists ? current.filter((u) => u !== usage) : [...current, usage];
    // Garante pelo menos 1 destino selecionado
    if (next.length === 0) return;
    updateDraft(item, { targetUsage: next });
  };

  const handleConfirmDeactivate = () => {
    if (!captureToDeactivate) return;
    updateDraft(captureToDeactivate, { approved: false, active: false });
    setCaptureToDeactivate(null);
  };

  const handleSaveBatch = async () => {
    if (!hasPendingChanges || isSaving) return;
    setIsSaving(true);
    setFeedback(null);

    const savedIds: string[] = [];
    const updatedMap = new Map<string, CaptureContractItem>();
    const failures: string[] = [];

    for (const captureId of modifiedIds) {
      const draft = drafts[captureId];
      try {
        const res = await fetch(`/api/media/captures/${encodeURIComponent(captureId)}/review`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            approved: draft.approved,
            validated_emotion: draft.emotionLabel,
            validated_level: draft.difficultyLevel,
            target_usage: draft.targetUsage,
            note: draft.note || undefined,
            active: draft.active,
          }),
        });
        if (res.status === 401) {
          router.replace('/login?next=/especialista&expired=1');
          router.refresh();
          return;
        }
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || `Falha HTTP ${res.status}`);
        }
        savedIds.push(captureId);
        updatedMap.set(captureId, data as CaptureContractItem);
      } catch (err) {
        failures.push(
          `${captureId}: ${err instanceof Error ? err.message : 'erro inesperado'}`
        );
      }
    }

    if (savedIds.length > 0) {
      setCaptures((prev) =>
        prev
          .map((item) => updatedMap.get(item.captureId) || item)
          .filter((item) => {
            const updated = updatedMap.get(item.captureId);
            if (!updated) return true;
            return !(updated.reviewStatus === 'rejected' && filterReviewStatus !== 'rejected');
          })
      );
      setDrafts((prev) => {
        const next = { ...prev };
        for (const id of savedIds) delete next[id];
        return next;
      });
    }

    if (failures.length > 0 && savedIds.length > 0) {
      setFeedback({
        type: 'err',
        text: `${savedIds.length} captura(s) atualizada(s), mas ${failures.length} falhou(aram): ${failures[0]}`,
      });
    } else if (failures.length > 0) {
      setFeedback({ type: 'err', text: `Erro ao salvar: ${failures[0]}` });
    } else {
      setFeedback({
        type: 'ok',
        text: `${savedIds.length} captura(s) auditada(s) e sincronizada(s) com o pacote de mídias.`,
      });
      setTimeout(() => setFeedback(null), 4000);
    }

    setIsSaving(false);
  };

  const approvedInPage = captures.filter((c) => getEffective(c).approved).length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const currentPage = Math.floor(offset / PAGE_LIMIT) + 1;

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Curadoria */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight flex items-center gap-2">
              <Award className="w-6 h-6 text-[#4F46E5]" />
              <span>Auditoria FACS & Liberação para o App</span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#10B981] text-xs font-bold">
              {approvedInPage} aprovada(s) nesta página
            </span>
            {mediaHealth && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${
                  mediaHealth.status === 'online'
                    ? 'bg-slate-100 text-slate-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                <Cpu className="w-3 h-3 text-[#4F46E5]" />
                <span>
                  Worker: {mediaHealth.device?.toUpperCase() || 'CPU'} • Fila:{' '}
                  {mediaHealth.queuePending}
                </span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Mapeamento clínico oficial (Contrato v1.2.0):{' '}
            <strong>Nível 1 = Ápice (mais fácil)</strong> até{' '}
            <strong>Nível 4 = Mínima (mais difícil)</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fetchCaptures()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>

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
                <span>Publicando...</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>
                  {hasPendingChanges
                    ? `Publicar Alterações (${modifiedIds.length})`
                    : 'Nenhuma alteração pendente'}
                </span>
              </>
            )}
          </button>
        </div>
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

      {/* Barra de Filtros */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3" /> Status de Revisão
          </label>
          <select
            value={filterReviewStatus}
            onChange={(e) => {
              const val = e.target.value;
              setFilterReviewStatus(val);
              setOffset(0);
              fetchCaptures({ reviewStatus: val, nextOffset: 0 });
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F172A] bg-[#F8FAFC] outline-none focus:border-[#4F46E5]"
          >
            <option value="todos">Todos os Status</option>
            <option value="volunteer_approved">Autorizadas pelo Voluntário</option>
            <option value="pending">Pendentes (IA)</option>
            <option value="approved">Aprovadas no App</option>
            <option value="rejected">Rejeitadas</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
            <Filter className="w-3 h-3" /> Emoção (8 Canônicas)
          </label>
          <select
            value={filterEmotion}
            onChange={(e) => {
              const val = e.target.value;
              setFilterEmotion(val);
              setOffset(0);
              fetchCaptures({ emotion: val, nextOffset: 0 });
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F172A] bg-[#F8FAFC] outline-none focus:border-[#4F46E5]"
          >
            <option value="todas">Todas as Emoções</option>
            {ALL_EMOTIONS.map((em) => (
              <option key={em.id} value={em.id}>
                {em.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
            <Activity className="w-3 h-3" /> Nível Clínico
          </label>
          <select
            value={filterLevel}
            onChange={(e) => {
              const val = e.target.value;
              setFilterLevel(val);
              setOffset(0);
              fetchCaptures({ level: val, nextOffset: 0 });
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F172A] bg-[#F8FAFC] outline-none focus:border-[#4F46E5]"
          >
            <option value="todos">Todos os Níveis</option>
            {DIFFICULTY_LEVELS.map((lvl) => (
              <option key={lvl.level} value={lvl.level}>
                {lvl.shortLabel} ({lvl.clinicalDifficulty})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col justify-end text-xs text-slate-500 sm:items-end">
          <span>
            Exibindo <strong className="text-[#0F172A]">{captures.length}</strong> de{' '}
            <strong className="text-[#0F172A]">{total}</strong> recortes
          </span>
          <span className="text-[11px] text-slate-400">
            Página {currentPage} de {totalPages}
          </span>
        </div>
      </div>

      {/* Grid de Capturas */}
      {captures.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {captures.map((item) => {
            const eff = getEffective(item);
            const isModified = Boolean(drafts[item.captureId]);
            const levelDef = getDifficultyDefinition(eff.difficultyLevel);
            const statusBadge = REVIEW_STATUS_BADGES[item.reviewStatus] || REVIEW_STATUS_BADGES.pending;
            const facs = item.facsValidation;
            const lowSharpness = typeof facs?.sharpnessScore === 'number' && facs.sharpnessScore < 60;

            return (
              <div
                key={item.captureId}
                className={`rounded-3xl border bg-white overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between ${
                  !eff.active
                    ? 'border-rose-300 ring-2 ring-rose-500/20 opacity-75'
                    : eff.approved
                    ? 'border-emerald-300 ring-2 ring-emerald-500/15'
                    : isModified
                    ? 'border-indigo-400 ring-2 ring-indigo-500/20'
                    : 'border-slate-200'
                }`}
              >
                {/* Imagem WebP + Ações */}
                <div className="relative aspect-square w-full bg-slate-900 overflow-hidden group">
                  <Image
                    src={item.thumbnailUrl || item.fileUrl}
                    alt={`Face ${eff.emotionLabel} ${item.participantCode}`}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      updateDraft(item, { approved: !eff.approved, active: true })
                    }
                    className={`absolute top-3 left-3 px-3 py-1.5 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 shadow-md transition-all active:scale-95 ${
                      eff.approved
                        ? 'bg-[#10B981] text-white hover:bg-emerald-600'
                        : 'bg-slate-900/85 hover:bg-emerald-600 text-white backdrop-blur-xs'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{eff.approved ? 'Aprovada no App' : 'Liberar para App'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCaptureToDeactivate(item)}
                    title="Rejeitar / Desativar imagem"
                    aria-label="Rejeitar ou desativar imagem"
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-rose-500 hover:text-white text-slate-600 shadow-md flex items-center justify-center transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  {/* Identificação LGPD (participantCode anônimo, nunca e-mail) */}
                  <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
                    <span className="bg-black/70 backdrop-blur-xs text-[10px] font-mono font-bold text-white px-2 py-0.5 rounded-md">
                      {item.participantCode}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${statusBadge.className}`}>
                      {statusBadge.label}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setInspectCapture(item)}
                    title="Inspecionar 512x512 e Telemetria FACS"
                    aria-label="Inspecionar detalhes FACS"
                    className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white shadow-md flex items-center justify-center transition-all"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>

                {/* Telemetria Py-Feat Resumida */}
                {facs && (
                  <div className="px-4 py-2 bg-[#F8FAFC] border-b border-slate-100 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-600">
                    <span title="Action Unit de pico e variação em relação ao baseline">
                      <strong className="text-[#4F46E5]">{facs.auPeak}</strong> Δ
                      {facs.deltaAuPeak?.toFixed(2)}
                    </span>
                    <span title="Confiança da emoção dominante Py-Feat">
                      IA {Math.round((facs.confidence || 0) * 100)}%
                    </span>
                    <span
                      title="Nitidez Laplaciana do recorte"
                      className={lowSharpness ? 'text-amber-600 font-bold' : ''}
                    >
                      Nit {Math.round(facs.sharpnessScore || 0)}
                    </span>
                  </div>
                )}

                {/* Controles do Especialista */}
                <div className="p-4 space-y-3 bg-white">
                  {/* Emoção FACS (8 canônicas) */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center justify-between">
                      <span>Emoção FACS</span>
                      {isModified && (
                        <span className="text-[10px] text-[#4F46E5] font-bold">Modificado</span>
                      )}
                    </label>
                    <select
                      value={eff.emotionLabel}
                      onChange={(e) =>
                        updateDraft(item, { emotionLabel: e.target.value as CanonicalEmotion })
                      }
                      className="w-full px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-[#F8FAFC] text-[#0F172A] focus:border-[#4F46E5] focus:ring-1 focus:ring-[#4F46E5] outline-none"
                    >
                      {ALL_EMOTIONS.map((em) => (
                        <option key={em.id} value={em.id}>
                          {em.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Nível Clínico Oficial (nivel1 = Ápice/Fácil .. nivel4 = Mínima/Difícil) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-500 uppercase">Nível Clínico:</span>
                      <span className="font-extrabold text-[#4F46E5]">
                        {levelDef.shortLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {DIFFICULTY_LEVELS.map((lvl) => {
                        const isSelected = eff.difficultyLevel === lvl.level;
                        return (
                          <button
                            key={lvl.level}
                            type="button"
                            onClick={() => updateDraft(item, { difficultyLevel: lvl.level })}
                            title={`${lvl.shortLabel} (${lvl.clinicalDifficulty} • ${lvl.scoreRange}): ${lvl.description}`}
                            className={`py-1.5 px-1 rounded-xl text-[10px] font-bold text-center transition-all truncate ${
                              isSelected
                                ? 'bg-[#4F46E5] text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            N{lvl.order} {lvl.intensityPt.slice(0, 3)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Destino no App (targetUsage) */}
                  <div className="space-y-1 pt-1 border-t border-slate-100">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">
                      Uso no App:
                    </span>
                    <div className="flex items-center gap-2">
                      {TARGET_USAGE_OPTIONS.map((opt) => {
                        const checked = eff.targetUsage.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => toggleTargetUsage(item, opt.value)}
                            className={`flex-1 py-1 px-2 rounded-lg text-[10px] font-bold border transition-all ${
                              checked
                                ? 'bg-indigo-50 border-indigo-200 text-[#4F46E5]'
                                : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-16 px-6 text-center space-y-3 bg-white rounded-3xl border border-slate-200">
          <Info className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-[#0F172A]">
            {isLoading
              ? 'Carregando capturas...'
              : 'Nenhum recorte encontrado para os filtros selecionados'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Quando voluntários enviarem vídeos e o worker Py-Feat processar os recortes, eles
            aparecerão automaticamente aqui para sua auditoria.
          </p>
        </div>
      )}

      {/* Paginação */}
      {total > PAGE_LIMIT && (
        <div className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-slate-200 text-xs">
          <button
            type="button"
            disabled={offset === 0 || isLoading}
            onClick={() => {
              const prevOffset = Math.max(0, offset - PAGE_LIMIT);
              setOffset(prevOffset);
              fetchCaptures({ nextOffset: prevOffset });
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            Anterior
          </button>
          <span className="font-semibold text-slate-500">
            Página {currentPage} de {totalPages}
          </span>
          <button
            type="button"
            disabled={offset + PAGE_LIMIT >= total || isLoading}
            onClick={() => {
              const nextOffset = offset + PAGE_LIMIT;
              setOffset(nextOffset);
              fetchCaptures({ nextOffset });
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-40"
          >
            Próxima
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modal de Desativação / Rejeição */}
      {captureToDeactivate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Rejeitar e Desativar Recorte?</h3>
                <p className="text-xs text-slate-500">
                  A imagem ({captureToDeactivate.participantCode}) será removida do pacote ativo do
                  app ao publicar alterações.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCaptureToDeactivate(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeactivate}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md active:scale-95 transition-all"
              >
                Marcar como Rejeitada
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Inspeção 512x512 + Telemetria FACS + Nota Clínica */}
      {inspectCapture && (
        <div
          onClick={() => setInspectCapture(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-2 max-h-[90vh]"
          >
            <div className="relative aspect-square bg-slate-950">
              <Image
                src={inspectCapture.fileUrl}
                alt={`Inspeção ${inspectCapture.captureId}`}
                fill
                unoptimized
                className="object-contain"
              />
            </div>

            <div className="p-6 flex flex-col justify-between overflow-y-auto space-y-4">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">
                      {inspectCapture.captureId} • v{inspectCapture.version}
                    </span>
                    <h3 className="text-lg font-black text-[#0F172A] capitalize">
                      {getEmotionDefinition(getEffective(inspectCapture).emotionLabel)?.label} —{' '}
                      {getDifficultyDefinition(getEffective(inspectCapture).difficultyLevel).shortLabel}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Participante: <strong>{inspectCapture.participantCode}</strong> •{' '}
                      {getAgeGroupLabel(inspectCapture.participantAgeGroup)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectCapture(null)}
                    aria-label="Fechar inspeção"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Ficha FACS Py-Feat */}
                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-2 text-xs">
                  <div className="font-bold text-[#0F172A] uppercase text-[10px] tracking-wider">
                    Telemetria Py-Feat ({inspectCapture.facsValidation.engine})
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Emoção IA</span>
                      <strong className="capitalize">
                        {inspectCapture.facsValidation.dominantEmotionPt} (
                        {Math.round(inspectCapture.facsValidation.confidence * 100)}%)
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Força / Intensidade</span>
                      <strong>{inspectCapture.facsValidation.intensityScore.toFixed(3)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">AU Pico / Δ Baseline</span>
                      <strong>
                        {inspectCapture.facsValidation.auPeak} (+
                        {inspectCapture.facsValidation.deltaAuPeak.toFixed(2)})
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Nitidez / Frame</span>
                      <strong>
                        {Math.round(inspectCapture.facsValidation.sharpnessScore)} • #
                        {inspectCapture.facsValidation.frame} (
                        {inspectCapture.facsValidation.secondInVideo.toFixed(1)}s)
                      </strong>
                    </div>
                  </div>
                  {inspectCapture.facsValidation.headPose && (
                    <div className="pt-1.5 border-t border-slate-200 text-[10px] font-mono text-slate-500">
                      Head Pose — Pitch: {inspectCapture.facsValidation.headPose.pitch ?? '—'}° | Yaw:{' '}
                      {inspectCapture.facsValidation.headPose.yaw ?? '—'}° | Roll:{' '}
                      {inspectCapture.facsValidation.headPose.roll ?? '—'}°
                    </div>
                  )}
                </div>

                {/* Nota Clínica */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Nota Clínica da Auditoria (opcional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={getEffective(inspectCapture).note}
                    onChange={(e) => updateDraft(inspectCapture, { note: e.target.value })}
                    placeholder="Ex.: Expressão nítida, boa iluminação, AU12 evidente..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#4F46E5] resize-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <span className="text-[10px] text-slate-400 font-mono">
                  {(inspectCapture.sizeBytes / 1024).toFixed(1)} KB • {inspectCapture.mimeType}
                </span>
                <button
                  type="button"
                  onClick={() => setInspectCapture(null)}
                  className="px-4 py-2 rounded-xl bg-[#4F46E5] text-white text-xs font-bold hover:bg-indigo-700"
                >
                  Concluir Inspeção
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
