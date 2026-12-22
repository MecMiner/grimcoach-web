'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  Gamepad2,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import {
  ChildProfileData,
  ClinicalAssessmentResult,
  SessionSummaryItem,
  getDifficultyDefinition,
} from '@/types';

interface ClinicalAnalyticsDashboardProps {
  initialProfiles: ChildProfileData[];
  initialError?: string | null;
  isSpecialist: boolean;
  isDevLocal?: boolean;
}

const AVATAR_OPTIONS = ['🦁', '🐼', '🦊', '🐨', '🐸', '🦄', '🚀', '🌟', '🐙', '🐢'];

const PHASE_NAMES: Record<number, string> = {
  1: 'Fase 1 • Comparar Expressões',
  2: 'Fase 2 • Selecionar Expressão',
  3: 'Fase 3 • Conectar Expressões',
  4: 'Fase 4 • Encontrar o Impostor',
  5: 'Fase 5 • Jogo da Memória',
  6: 'Fase 6 • Pisca-Pisca',
  7: 'Fase 7 • Sorriso (FACS)',
  8: 'Fase 8 • Mestre Mandou',
  9: 'Fase 9 • Imitar Expressão',
  10: 'Fase 10 • Pós-teste Clínico',
};

const TASK_TYPE_LABELS: Record<string, string> = {
  compare: 'Comparação (Fotos)',
  identify: 'Identificação (Foto)',
  impostor: 'Impostor',
  video_identify: 'Identificação (Vídeo)',
  video_compare: 'Comparação (Vídeo)',
  video_imitate: 'Imitação de Vídeo (FACS)',
  camera_imitate: 'Produção na Câmera (FACS)',
};

function formatDateBr(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatMs(ms?: number | null): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return '—';
  return `${(ms / 1000).toFixed(2)}s`;
}

function DeltaBadge({ pre, post }: { pre?: number | null; post?: number | null }) {
  if (typeof pre !== 'number' || typeof post !== 'number') return null;
  const delta = Math.round(post - pre);
  const positive = delta > 0;
  const neutral = delta === 0;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
        positive
          ? 'bg-emerald-100 text-emerald-700'
          : neutral
          ? 'bg-slate-100 text-slate-600'
          : 'bg-rose-100 text-rose-700'
      }`}
    >
      {positive ? `+${delta}%` : `${delta}%`}
    </span>
  );
}

export default function ClinicalAnalyticsDashboard({
  initialProfiles,
  initialError = null,
  isSpecialist,
  isDevLocal = false,
}: ClinicalAnalyticsDashboardProps) {
  const [profiles, setProfiles] = useState<ChildProfileData[]>(initialProfiles);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'todos' | 'sem_pre' | 'em_treino' | 'completo'>('todos');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    initialError ? { type: 'err', text: initialError } : null
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Modais de criação e vínculo anônimo
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newNickname, setNewNickname] = useState('');
  const [newAvatar, setNewAvatar] = useState('🦁');
  const [isCreating, setIsCreating] = useState(false);

  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkCode, setLinkCode] = useState('');
  const [isLinking, setIsLinking] = useState(false);

  // Modal de análise detalhada (Pré/Pós-teste + Sessões)
  const [selectedProfile, setSelectedProfile] = useState<ChildProfileData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailAssessments, setDetailAssessments] = useState<ClinicalAssessmentResult[]>([]);
  const [detailSessions, setDetailSessions] = useState<SessionSummaryItem[]>([]);
  const [detailTab, setDetailTab] = useState<'comparativo' | 'tentativas' | 'sessoes'>('comparativo');
  const [togglingPhase10Id, setTogglingPhase10Id] = useState<string | null>(null);

  const refreshProfiles = async () => {
    setIsRefreshing(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/profiles', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Não foi possível atualizar os participantes.');
      setProfiles(data.profiles || []);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Falha ao recarregar dados.',
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCreateAnonymousProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newNickname.trim().length < 2) return;
    setIsCreating(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname: newNickname.trim(), avatarIcon: newAvatar }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Erro ao criar perfil anônimo.');
      const created = data.profile as ChildProfileData;
      setProfiles((prev) => [created, ...prev]);
      setIsCreateModalOpen(false);
      setNewNickname('');
      setFeedback({
        type: 'ok',
        text: `Participante anônimo "${created.nickname}" criado! Código para o aplicativo: ${created.accessCode}`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao criar perfil.',
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleLinkProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = linkCode.trim().toUpperCase();
    if (!cleaned) return;
    setIsLinking(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/profiles/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessCode: cleaned }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Não foi possível vincular o código.');
      const linkedProfile = data.profile as ChildProfileData;
      setProfiles((prev) => {
        const exists = prev.some((p) => p.id === linkedProfile.id);
        return exists
          ? prev.map((p) => (p.id === linkedProfile.id ? linkedProfile : p))
          : [linkedProfile, ...prev];
      });
      setIsLinkModalOpen(false);
      setLinkCode('');
      setFeedback({
        type: 'ok',
        text: `Participante ${linkedProfile.nickname} (${linkedProfile.accessCode}) vinculado à sua conta!`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao vincular código.',
      });
    } finally {
      setIsLinking(false);
    }
  };

  const handleOpenDetails = async (profile: ChildProfileData) => {
    setSelectedProfile(profile);
    setDetailTab('comparativo');
    setDetailAssessments([]);
    setDetailSessions(profile.sessionHistory || []);
    setDetailLoading(true);

    try {
      const res = await fetch(`/api/profiles/${encodeURIComponent(profile.id)}/analytics`, {
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        setDetailAssessments(data.assessments || []);
        if (Array.isArray(data.sessions) && data.sessions.length > 0) {
          setDetailSessions(data.sessions);
        }
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const handleTogglePhase10 = async (profile: ChildProfileData) => {
    if (!isSpecialist || togglingPhase10Id) return;
    const nextState = !profile.phase10Config?.unlockedByServer;
    setTogglingPhase10Id(profile.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/profiles/${encodeURIComponent(profile.id)}/phase10`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unlockedByServer: nextState }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Falha ao atualizar Fase 10.');
      const updated = data.profile as ChildProfileData;
      setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      if (selectedProfile?.id === updated.id) {
        setSelectedProfile(updated);
      }
      setFeedback({
        type: 'ok',
        text: nextState
          ? `Pós-teste (Fase 10) liberado remotamente para ${updated.nickname} (${updated.accessCode}).`
          : `Liberação remota da Fase 10 removida para ${updated.nickname} (${updated.accessCode}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao atualizar Fase 10.',
      });
    } finally {
      setTogglingPhase10Id(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // ignora se indisponível
    }
  };

  const handleExportAnonymousCsv = () => {
    const headers = [
      'codigo_anonimo',
      'apelido',
      'nivel_jogador',
      'pontos',
      'estrelas',
      'sessoes_jogadas',
      'pre_geral_pct',
      'pre_reconhecimento_pct',
      'pre_producao_pct',
      'pre_tempo_rec_ms',
      'pos_geral_pct',
      'pos_reconhecimento_pct',
      'pos_producao_pct',
      'pos_tempo_rec_ms',
      'delta_geral_pct',
    ];

    const rows = profiles.map((p) => {
      const pre = p.preTestResult;
      const post = p.postTestResult;
      const delta =
        pre && post ? Math.round(post.overallAccuracyPct - pre.overallAccuracyPct) : '';
      return [
        p.accessCode,
        `"${(p.nickname || p.accessCode).replace(/"/g, '""')}"`,
        p.playerLevel,
        p.score,
        p.stars,
        p.totalSessionsPlayed,
        pre ? pre.overallAccuracyPct : '',
        pre ? pre.recognitionAccuracyPct : '',
        pre ? pre.productionAccuracyPct : '',
        pre ? pre.avgRecognitionTimeMs : '',
        post ? post.overallAccuracyPct : '',
        post ? post.recognitionAccuracyPct : '',
        post ? post.productionAccuracyPct : '',
        post ? post.avgRecognitionTimeMs : '',
        delta,
      ].join(',');
    });

    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grimcoach_estudo_anonimo_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // KPIs agregados
  const stats = useMemo(() => {
    const withPre = profiles.filter((p) => Boolean(p.preTestResult));
    const withPost = profiles.filter((p) => Boolean(p.postTestResult));
    const paired = profiles.filter((p) => Boolean(p.preTestResult && p.postTestResult));

    const avgPre =
      withPre.length > 0
        ? Math.round(
            withPre.reduce((acc, p) => acc + (p.preTestResult?.overallAccuracyPct || 0), 0) /
              withPre.length
          )
        : null;

    const avgPost =
      withPost.length > 0
        ? Math.round(
            withPost.reduce((acc, p) => acc + (p.postTestResult?.overallAccuracyPct || 0), 0) /
              withPost.length
          )
        : null;

    const avgGain =
      paired.length > 0
        ? Math.round(
            paired.reduce(
              (acc, p) =>
                acc +
                ((p.postTestResult?.overallAccuracyPct || 0) -
                  (p.preTestResult?.overallAccuracyPct || 0)),
              0
            ) / paired.length
          )
        : null;

    const totalSessions = profiles.reduce((acc, p) => acc + (p.totalSessionsPlayed || 0), 0);

    return {
      total: profiles.length,
      preCount: withPre.length,
      postCount: withPost.length,
      avgPre,
      avgPost,
      avgGain,
      totalSessions,
    };
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profiles.filter((p) => {
      const matchSearch =
        !q ||
        (p.nickname || '').toLowerCase().includes(q) ||
        (p.accessCode || '').toLowerCase().includes(q);

      const hasPre = Boolean(p.preTestResult);
      const hasPost = Boolean(p.postTestResult);
      const matchStage =
        stageFilter === 'todos'
          ? true
          : stageFilter === 'sem_pre'
          ? !hasPre
          : stageFilter === 'em_treino'
          ? hasPre && !hasPost
          : hasPre && hasPost;

      return matchSearch && matchStage;
    });
  }, [profiles, searchQuery, stageFilter]);

  // Avaliações mais recentes para o modal detalhado
  const activePreTest =
    detailAssessments.find((a) => a.mode === 'pre_test') || selectedProfile?.preTestResult || null;
  const activePostTest =
    detailAssessments.find((a) => a.mode === 'post_test') || selectedProfile?.postTestResult || null;

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Seção */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-[#4F46E5]" />
              <span>Análise de Pré-teste, Pós-teste & Evolução</span>
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-[#4F46E5] border border-indigo-100 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Estudo Anônimo (Apelido + GRIM-XXXX)
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {isSpecialist
              ? 'Acompanhamento longitudinal anonimizado de todos os participantes sincronizados pelo aplicativo mobile.'
              : 'Acompanhe o desempenho no pré-teste, nas sessões de treino e no pós-teste usando apenas apelidos e códigos anônimos.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 active:scale-95 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo Perfil Anônimo</span>
          </button>

          <button
            type="button"
            onClick={() => setIsLinkModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#F97316]" />
            <span>Vincular Código</span>
          </button>

          {isSpecialist && profiles.length > 0 && (
            <button
              type="button"
              onClick={handleExportAnonymousCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </button>
          )}

          <button
            type="button"
            disabled={isRefreshing}
            onClick={refreshProfiles}
            aria-label="Atualizar dados"
            className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {isDevLocal && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Você entrou com o login local de desenvolvimento. Para visualizar, criar ou vincular
            participantes reais do MongoDB Atlas, faça login ou crie uma conta conectada à{' '}
            <strong>grimcoach-api</strong>.
          </span>
        </div>
      )}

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

      {/* Cards de KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Participantes</span>
            <Users className="w-4 h-4 text-[#4F46E5]" />
          </div>
          <p className="text-2xl font-black text-[#0F172A]">{stats.total}</p>
          <p className="text-[11px] text-slate-500">Perfis anônimos monitorados</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Pré-teste (Base)</span>
            <Activity className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-black text-[#0F172A]">
            {stats.avgPre !== null ? `${stats.avgPre}%` : '—'}
          </p>
          <p className="text-[11px] text-slate-500">
            {stats.preCount} de {stats.total} concluído(s)
          </p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Pós-teste & Ganho</span>
            <TrendingUp className="w-4 h-4 text-[#10B981]" />
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-black text-[#0F172A]">
              {stats.avgPost !== null ? `${stats.avgPost}%` : '—'}
            </p>
            {stats.avgGain !== null && (
              <span
                className={`text-xs font-extrabold ${
                  stats.avgGain >= 0 ? 'text-[#10B981]' : 'text-rose-600'
                }`}
              >
                ({stats.avgGain >= 0 ? `+${stats.avgGain}%` : `${stats.avgGain}%`})
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500">{stats.postCount} pós-teste(s) finalizado(s)</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Sessões Fases 1–9</span>
            <Gamepad2 className="w-4 h-4 text-[#F97316]" />
          </div>
          <p className="text-2xl font-black text-[#0F172A]">{stats.totalSessions}</p>
          <p className="text-[11px] text-slate-500">Práticas sincronizadas no estudo</p>
        </div>
      </div>

      {/* Barra de Busca e Filtro */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por apelido ou código GRIM-XXXX..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-[#0F172A] outline-none focus:border-[#4F46E5]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'sem_pre', label: 'Sem Pré-teste' },
            { id: 'em_treino', label: 'Em Treino' },
            { id: 'completo', label: 'Pré + Pós' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStageFilter(tab.id as typeof stageFilter)}
              className={`px-3 py-1.5 rounded-xl transition-all ${
                stageFilter === tab.id
                  ? 'bg-[#4F46E5] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards de Participantes Anônimos */}
      {filteredProfiles.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredProfiles.map((profile) => {
            const pre = profile.preTestResult;
            const post = profile.postTestResult;
            const anonymousLabel = profile.nickname || profile.accessCode;

            return (
              <div
                key={profile.id}
                className="bg-white rounded-3xl border border-slate-200 shadow-2xs hover:shadow-md transition-all p-5 flex flex-col justify-between space-y-5"
              >
                {/* Identificação estritamente anônima */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-2xl shrink-0">
                      {profile.avatarIcon || '🦁'}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-[#0F172A]">
                          {anonymousLabel}
                        </h3>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(profile.accessCode)}
                          title="Copiar código de vínculo para o aplicativo"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-[#4F46E5] font-mono text-[11px] font-extrabold transition-colors"
                        >
                          <span>{profile.accessCode}</span>
                          {copiedCode === profile.accessCode ? (
                            <CheckCircle2 className="w-3 h-3 text-[#10B981]" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-60" />
                          )}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1">
                        <span>Nível {profile.playerLevel}</span>
                        <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {profile.stars}
                        </span>
                        <span>{profile.score} pts</span>
                        <span>{profile.totalSessionsPlayed} sessões</span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
                      pre && post
                        ? 'bg-emerald-100 text-emerald-700'
                        : pre
                        ? 'bg-indigo-100 text-[#4F46E5]'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {pre && post
                      ? 'Pré + Pós Concluídos'
                      : pre
                      ? 'Em Treinamento'
                      : 'Aguardando Pré-teste'}
                  </span>
                </div>

                {/* Comparativo Pré-teste vs Pós-teste */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F8FAFC] p-3.5 rounded-2xl border border-slate-200/80">
                  {[
                    {
                      label: 'Geral',
                      preVal: pre?.overallAccuracyPct,
                      postVal: post?.overallAccuracyPct,
                    },
                    {
                      label: 'Reconhecimento',
                      preVal: pre?.recognitionAccuracyPct,
                      postVal: post?.recognitionAccuracyPct,
                    },
                    {
                      label: 'Produção (FACS)',
                      preVal: pre?.productionAccuracyPct,
                      postVal: post?.productionAccuracyPct,
                    },
                  ].map((metric) => (
                    <div key={metric.label} className="bg-white p-3 rounded-xl border border-slate-200/70 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          {metric.label}
                        </span>
                        <DeltaBadge pre={metric.preVal} post={metric.postVal} />
                      </div>

                      <div className="flex items-baseline justify-between text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Pré</span>
                          <strong className="text-slate-700">
                            {typeof metric.preVal === 'number' ? `${metric.preVal}%` : '—'}
                          </strong>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 block">Pós</span>
                          <strong className="text-[#4F46E5]">
                            {typeof metric.postVal === 'number' ? `${metric.postVal}%` : '—'}
                          </strong>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-sky-400 rounded-full"
                            style={{ width: `${metric.preVal ?? 0}%` }}
                          />
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#10B981] rounded-full"
                            style={{ width: `${metric.postVal ?? 0}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Rodapé de Ações */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      Última sync: {formatDateBr(profile.lastSyncedAt || profile.updatedAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isSpecialist && (
                      <button
                        type="button"
                        disabled={togglingPhase10Id === profile.id}
                        onClick={() => handleTogglePhase10(profile)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                          profile.phase10Config?.unlockedByServer
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {profile.phase10Config?.unlockedByServer ? (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            <span>Fase 10 Liberada</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>Liberar Pós-teste</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenDetails(profile)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#4F46E5] text-xs font-bold transition-all"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Ver Análise</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <Sparkles className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-[#0F172A]">
            {profiles.length === 0
              ? 'Nenhum participante anônimo cadastrado ainda'
              : 'Nenhum participante encontrado com os filtros atuais'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Crie um perfil usando apenas um <strong>apelido ou numeração</strong> (ex.:{' '}
            <span className="font-mono">PART-001</span>) para gerar o código{' '}
            <span className="font-mono font-bold">GRIM-XXXX</span> ou vincule um código já criado no
            aplicativo mobile.
          </p>
        </div>
      )}

      {/* MODAL: CRIAR PERFIL ANÔNIMO */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-5"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Novo Participante Anônimo</h3>
                <p className="text-xs text-slate-500">
                  Use apenas apelido ou numeração (nunca o nome completo da criança).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                aria-label="Fechar"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAnonymousProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Apelido ou Numeração do Estudo *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={newNickname}
                  onChange={(e) => setNewNickname(e.target.value)}
                  placeholder="Ex.: PART-001 ou Leãozinho"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">Avatar</label>
                <div className="grid grid-cols-5 gap-2">
                  {AVATAR_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setNewAvatar(emoji)}
                      className={`h-11 rounded-xl text-xl flex items-center justify-center border transition-all ${
                        newAvatar === emoji
                          ? 'bg-indigo-50 border-[#4F46E5] ring-2 ring-[#4F46E5]/20'
                          : 'bg-[#F8FAFC] border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isCreating ? 'Criando...' : 'Gerar Código GRIM-XXXX'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VINCULAR CÓDIGO GRIM-XXXX */}
      {isLinkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-5"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Vincular Perfil por Código</h3>
                <p className="text-xs text-slate-500">
                  Digite o código anônimo exibido no aplicativo mobile da criança.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsLinkModalOpen(false)}
                aria-label="Fechar"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLinkProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Código de Vínculo *
                </label>
                <input
                  type="text"
                  required
                  value={linkCode}
                  onChange={(e) => setLinkCode(e.target.value.toUpperCase())}
                  placeholder="Ex.: GRIM-4821"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm uppercase text-[#0F172A] outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsLinkModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isLinking}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#F97316] hover:bg-orange-600 disabled:opacity-50"
                >
                  {isLinking ? 'Vinculando...' : 'Vincular Participante'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ANÁLISE CLÍNICA DETALHADA (PRÉ vs PÓS + TENTATIVAS + SESSÕES) */}
      {selectedProfile && (
        <div
          onClick={() => setSelectedProfile(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Topo do Modal */}
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-2xl">
                  {selectedProfile.avatarIcon || '🦁'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-[#0F172A]">
                      {selectedProfile.nickname || selectedProfile.accessCode}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-[#4F46E5] font-mono text-xs font-bold">
                      {selectedProfile.accessCode}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Relatório clínico anônimo • Nível {selectedProfile.playerLevel} •{' '}
                    {selectedProfile.totalSessionsPlayed} sessões concluídas
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                aria-label="Fechar análise"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Abas do Modal */}
            <div className="px-6 pt-3 border-b border-slate-100 flex items-center gap-2 text-xs font-bold">
              {[
                { id: 'comparativo', label: 'Comparativo Pré × Pós' },
                { id: 'tentativas', label: 'Tentativas Detalhadas (FACS)' },
                { id: 'sessoes', label: `Sessões das Fases (${detailSessions.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailTab(tab.id as typeof detailTab)}
                  className={`px-4 py-2.5 border-b-2 transition-all ${
                    detailTab === tab.id
                      ? 'border-[#4F46E5] text-[#4F46E5]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Conteúdo do Modal */}
            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {detailLoading ? (
                <div className="py-12 text-center text-xs font-bold text-slate-400 flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Carregando telemetria clínica...</span>
                </div>
              ) : detailTab === 'comparativo' ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { title: 'Pré-teste (1º Acesso)', data: activePreTest, accent: 'sky' },
                      { title: 'Pós-teste (Fase 10)', data: activePostTest, accent: 'emerald' },
                    ].map((block) => (
                      <div
                        key={block.title}
                        className="p-5 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-extrabold text-[#0F172A]">{block.title}</h4>
                          {block.data ? (
                            <span className="text-[11px] font-bold text-slate-500">
                              Protocolo v{block.data.protocolVersion}
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-slate-400">Pendente</span>
                          )}
                        </div>

                        {block.data ? (
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                Acurácia Geral
                              </span>
                              <strong className="text-xl font-black text-[#4F46E5]">
                                {block.data.overallAccuracyPct}%
                              </strong>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                Duração Total
                              </span>
                              <strong className="text-xl font-black text-[#0F172A]">
                                {block.data.totalDurationSeconds}s
                              </strong>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                Reconhecimento
                              </span>
                              <strong className="text-sm font-extrabold text-[#0F172A]">
                                {block.data.recognitionAccuracyPct}% ({block.data.recognitionHits}/
                                {block.data.recognitionTotal})
                              </strong>
                              <span className="block text-[10px] text-slate-400">
                                Tempo médio: {formatMs(block.data.avgRecognitionTimeMs)}
                              </span>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                Produção (FACS)
                              </span>
                              <strong className="text-sm font-extrabold text-[#0F172A]">
                                {block.data.productionAccuracyPct}% ({block.data.productionHits}/
                                {block.data.productionTotal})
                              </strong>
                              <span className="block text-[10px] text-slate-400">
                                Tempo médio: {formatMs(block.data.avgProductionTimeMs)}
                              </span>
                            </div>
                            <div className="col-span-2 text-[11px] text-slate-500">
                              Finalizado em: <strong>{formatDateBr(block.data.finishedAt)}</strong>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500 py-4">
                            Esta avaliação ainda não foi realizada ou sincronizada pelo aplicativo.
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Resumo de Evolução quando há Pré e Pós */}
                  {activePreTest && activePostTest && (
                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div className="space-y-0.5">
                        <span className="font-extrabold text-emerald-900 block">
                          Evolução Clínica Registrada (Pós − Pré)
                        </span>
                        <span className="text-emerald-800">
                          Comparação direta entre a linha de base inicial e a reavaliação da Fase 10.
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="bg-white px-3 py-2 rounded-xl border border-emerald-200">
                          <span className="text-[10px] text-slate-400 block">Geral</span>
                          <DeltaBadge
                            pre={activePreTest.overallAccuracyPct}
                            post={activePostTest.overallAccuracyPct}
                          />
                        </div>
                        <div className="bg-white px-3 py-2 rounded-xl border border-emerald-200">
                          <span className="text-[10px] text-slate-400 block">Reconhecimento</span>
                          <DeltaBadge
                            pre={activePreTest.recognitionAccuracyPct}
                            post={activePostTest.recognitionAccuracyPct}
                          />
                        </div>
                        <div className="bg-white px-3 py-2 rounded-xl border border-emerald-200">
                          <span className="text-[10px] text-slate-400 block">Produção FACS</span>
                          <DeltaBadge
                            pre={activePreTest.productionAccuracyPct}
                            post={activePostTest.productionAccuracyPct}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : detailTab === 'tentativas' ? (
                <div className="space-y-5">
                  {[
                    { label: 'Pré-teste', data: activePreTest },
                    { label: 'Pós-teste', data: activePostTest },
                  ]
                    .filter((b) => Boolean(b.data))
                    .map((block) => (
                      <div key={block.label} className="space-y-3">
                        <h4 className="text-sm font-extrabold text-[#0F172A]">
                          {block.label} — Detalhamento das Provas
                        </h4>

                        {block.data?.recognitionTrials && block.data.recognitionTrials.length > 0 && (
                          <div className="overflow-x-auto rounded-2xl border border-slate-200">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-[#F8FAFC] text-[10px] uppercase text-slate-500 border-b border-slate-200">
                                <tr>
                                  <th className="px-3 py-2">#</th>
                                  <th className="px-3 py-2">Tarefa</th>
                                  <th className="px-3 py-2">Alvo</th>
                                  <th className="px-3 py-2">Resposta</th>
                                  <th className="px-3 py-2">Tempo</th>
                                  <th className="px-3 py-2">Resultado</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {block.data.recognitionTrials.map((t, i) => (
                                  <tr key={i} className="hover:bg-slate-50/70">
                                    <td className="px-3 py-2 font-mono">{t.trialNumber}</td>
                                    <td className="px-3 py-2">
                                      {TASK_TYPE_LABELS[t.taskType] || t.taskType}
                                    </td>
                                    <td className="px-3 py-2 capitalize font-semibold">
                                      {t.targetEmotion}
                                    </td>
                                    <td className="px-3 py-2 capitalize">{t.selectedEmotion}</td>
                                    <td className="px-3 py-2 font-mono">
                                      {formatMs(t.reactionTimeMs)}
                                    </td>
                                    <td className="px-3 py-2">
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                          t.isCorrect
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : 'bg-rose-100 text-rose-700'
                                        }`}
                                      >
                                        {t.isCorrect ? 'Acerto' : 'Erro'}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {block.data?.productionTrials && block.data.productionTrials.length > 0 && (
                          <div className="overflow-x-auto rounded-2xl border border-slate-200">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-[#F8FAFC] text-[10px] uppercase text-slate-500 border-b border-slate-200">
                                <tr>
                                  <th className="px-3 py-2">#</th>
                                  <th className="px-3 py-2">Prova Motora (FACS)</th>
                                  <th className="px-3 py-2">Emoção Alvo</th>
                                  <th className="px-3 py-2">Confiança Pico</th>
                                  <th className="px-3 py-2">Tempo</th>
                                  <th className="px-3 py-2">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {block.data.productionTrials.map((t, i) => (
                                  <tr key={i} className="hover:bg-slate-50/70">
                                    <td className="px-3 py-2 font-mono">{t.trialNumber}</td>
                                    <td className="px-3 py-2">
                                      {TASK_TYPE_LABELS[t.taskType] || t.taskType}
                                    </td>
                                    <td className="px-3 py-2 capitalize font-semibold">
                                      {t.targetEmotion}
                                    </td>
                                    <td className="px-3 py-2 font-mono">
                                      {Math.round((t.peakConfidence || 0) * 100)}%
                                    </td>
                                    <td className="px-3 py-2 font-mono">
                                      {formatMs(t.reactionTimeMs)}
                                    </td>
                                    <td className="px-3 py-2">
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                          t.success
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : t.skipped
                                            ? 'bg-amber-100 text-amber-700'
                                            : 'bg-rose-100 text-rose-700'
                                        }`}
                                      >
                                        {t.success ? 'Concluída' : t.skipped ? 'Pulada' : 'Não atingiu'}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    ))}

                  {!activePreTest && !activePostTest && (
                    <p className="text-center text-xs text-slate-500 py-8">
                      Nenhuma avaliação de pré ou pós-teste sincronizada ainda para este participante.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {detailSessions.length > 0 ? (
                    <div className="overflow-x-auto rounded-2xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F8FAFC] text-[10px] uppercase text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-2.5">Fase</th>
                            <th className="px-3 py-2.5">Nível</th>
                            <th className="px-3 py-2.5">Acurácia</th>
                            <th className="px-3 py-2.5">Tempo</th>
                            <th className="px-3 py-2.5">Estrelas / Pts</th>
                            <th className="px-3 py-2.5">Data</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {detailSessions.map((s, idx) => (
                            <tr key={s.clientEventId || s.id || idx} className="hover:bg-slate-50">
                              <td className="px-3 py-2.5 font-bold text-[#0F172A]">
                                {PHASE_NAMES[s.phaseId] || `Fase ${s.phaseId} • ${s.phaseKey}`}
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-[#4F46E5] text-[10px] font-bold">
                                  {getDifficultyDefinition(s.level).shortLabel}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 font-extrabold text-emerald-700">
                                {Math.round(s.accuracyPercentage)}%
                              </td>
                              <td className="px-3 py-2.5 font-mono">{s.totalTimeSeconds}s</td>
                              <td className="px-3 py-2.5 font-semibold">
                                {'⭐'.repeat(Math.max(1, Math.min(3, s.starsRating || 1)))} •{' '}
                                +{s.pointsEarned} pts
                              </td>
                              <td className="px-3 py-2.5 text-slate-500">
                                {formatDateBr(s.finishedAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-center text-xs text-slate-500 py-8">
                      Nenhuma sessão de treino das Fases 1 a 9 sincronizada ainda.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
