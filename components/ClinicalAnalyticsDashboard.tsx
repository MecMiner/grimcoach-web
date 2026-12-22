'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  Gamepad2,
  KeyRound,
  Link2,
  Lock,
  MessageCircle,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Share2,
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
  initialLinkCode?: string;
}

const AVATAR_OPTIONS = ['🦁', '🐼', '🦊', '🐨', '🐸', '🦄', '🚀', '🌟', '🐙', '🐢'];

const PHASE_NAMES: Record<number, string> = {
  1: 'Fase 1 • Comparar Expressões',
  2: 'Fase 2 • Escolher a Expressão',
  3: 'Fase 3 • Ligar Expressões',
  4: 'Fase 4 • Achar a Diferente',
  5: 'Fase 5 • Jogo da Memória',
  6: 'Fase 6 • Pisca-Pisca',
  7: 'Fase 7 • Hora do Sorriso',
  8: 'Fase 8 • Mestre Mandou',
  9: 'Fase 9 • Imitar Expressões',
  10: 'Fase 10 • Avaliação Final',
};

const TASK_TYPE_LABELS: Record<string, string> = {
  compare: 'Comparar fotos',
  identify: 'Reconhecer foto',
  impostor: 'Achar a diferente',
  video_identify: 'Reconhecer vídeo',
  video_compare: 'Comparar vídeos',
  video_imitate: 'Imitar o vídeo',
  camera_imitate: 'Fazer na câmera',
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
  return `${(ms / 1000).toFixed(1)}s`;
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
  initialLinkCode = '',
}: ClinicalAnalyticsDashboardProps) {
  const [profiles, setProfiles] = useState<ChildProfileData[]>(initialProfiles);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'todos' | 'sem_pre' | 'em_treino' | 'completo'>(
    'todos'
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    initialError ? { type: 'err', text: initialError } : null
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Modais de criação, vínculo e compartilhamento
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newNickname, setNewNickname] = useState('');
  const [newAvatar, setNewAvatar] = useState('🦁');
  const [isCreating, setIsCreating] = useState(false);

  const normalizedInitialLink = initialLinkCode.trim().toUpperCase();
  const alreadyHasInitialLink = Boolean(
    normalizedInitialLink &&
      initialProfiles.some((p) => p.accessCode.toUpperCase() === normalizedInitialLink)
  );

  const [isLinkModalOpen, setIsLinkModalOpen] = useState(
    Boolean(normalizedInitialLink && !alreadyHasInitialLink)
  );
  const [linkCode, setLinkCode] = useState(normalizedInitialLink);
  const [isLinking, setIsLinking] = useState(false);

  const [shareProfile, setShareProfile] = useState<ChildProfileData | null>(null);

  // Modal de detalhes
  const [selectedProfile, setSelectedProfile] = useState<ChildProfileData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailAssessments, setDetailAssessments] = useState<ClinicalAssessmentResult[]>([]);
  const [detailSessions, setDetailSessions] = useState<SessionSummaryItem[]>([]);
  const [detailTab, setDetailTab] = useState<'comparativo' | 'tentativas' | 'sessoes'>('comparativo');
  const [togglingPhase10Id, setTogglingPhase10Id] = useState<string | null>(null);

  const copyToClipboard = async (text: string, token: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(token);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignora se clipboard indisponível
    }
  };

  const refreshProfiles = async () => {
    setIsRefreshing(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/profiles', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Não foi possível atualizar a lista.');
      setProfiles(data.profiles || []);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Falha ao atualizar.',
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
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
      if (!res.ok) throw new Error(data?.error || 'Erro ao criar perfil.');
      const created = data.profile as ChildProfileData;
      setProfiles((prev) => [created, ...prev]);
      setIsCreateModalOpen(false);
      setNewNickname('');
      setShareProfile(created);
      setFeedback({
        type: 'ok',
        text: `Perfil "${created.nickname}" criado! Código para o aplicativo: ${created.accessCode}`,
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
      if (!res.ok) throw new Error(data?.error || 'Não foi possível vincular este código.');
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
        text: `Perfil "${linkedProfile.nickname}" (${linkedProfile.accessCode}) adicionado à sua conta!`,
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
      if (!res.ok) throw new Error(data?.error || 'Falha ao atualizar a Fase 10.');
      const updated = data.profile as ChildProfileData;
      setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      if (selectedProfile?.id === updated.id) {
        setSelectedProfile(updated);
      }
      setFeedback({
        type: 'ok',
        text: nextState
          ? `Avaliação Final (Fase 10) liberada para ${updated.nickname}.`
          : `Liberação manual da Fase 10 removida para ${updated.nickname}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao atualizar a Fase 10.',
      });
    } finally {
      setTogglingPhase10Id(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'codigo',
      'apelido',
      'nivel',
      'pontos',
      'estrelas',
      'atividades_realizadas',
      'avaliacao_inicial_geral_pct',
      'avaliacao_inicial_reconhecimento_pct',
      'avaliacao_inicial_camera_pct',
      'avaliacao_final_geral_pct',
      'avaliacao_final_reconhecimento_pct',
      'avaliacao_final_camera_pct',
      'evolucao_geral_pct',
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
        post ? post.overallAccuracyPct : '',
        post ? post.recognitionAccuracyPct : '',
        post ? post.productionAccuracyPct : '',
        delta,
      ].join(',');
    });

    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grimcoach_acompanhamento_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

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

  const activePreTest =
    detailAssessments.find((a) => a.mode === 'pre_test') || selectedProfile?.preTestResult || null;
  const activePostTest =
    detailAssessments.find((a) => a.mode === 'post_test') || selectedProfile?.postTestResult || null;

  const shareOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.grimcoach.com.br';
  const shareLink = shareProfile
    ? `${shareOrigin}/app?vincular=${encodeURIComponent(shareProfile.accessCode)}`
    : '';
  const whatsappHref = shareProfile
    ? `https://wa.me/?text=${encodeURIComponent(
        `Olá! Compartilhei o acompanhamento de ${shareProfile.nickname || shareProfile.accessCode} no GrimCoach.\n\nAcesse pelo link: ${shareLink}\nOu use o código na sua conta: ${shareProfile.accessCode}`
      )}`
    : '#';

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Seção */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 no-print">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#4F46E5]" />
            <span>Acompanhamento e Evolução</span>
          </h2>
          <p className="text-xs text-slate-500">
            {isSpecialist
              ? 'Veja os resultados da avaliação inicial, das atividades e da avaliação final.'
              : 'Acompanhe o progresso e compartilhe a evolução com outros responsáveis, professores ou terapeutas.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 active:scale-95 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo Perfil</span>
          </button>

          <button
            type="button"
            onClick={() => setIsLinkModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#F97316]" />
            <span>Adicionar por Código</span>
          </button>

          {isSpecialist && profiles.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Planilha</span>
            </button>
          )}

          <button
            type="button"
            disabled={isRefreshing}
            onClick={refreshProfiles}
            aria-label="Atualizar lista"
            className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 no-print ${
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

      {/* Resumo Geral */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Perfis</span>
            <Users className="w-4 h-4 text-[#4F46E5]" />
          </div>
          <p className="text-2xl font-black text-[#0F172A]">{stats.total}</p>
          <p className="text-[11px] text-slate-500">Acompanhados aqui</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Avaliação Inicial</span>
            <Activity className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-black text-[#0F172A]">
            {stats.avgPre !== null ? `${stats.avgPre}%` : '—'}
          </p>
          <p className="text-[11px] text-slate-500">
            {stats.preCount} de {stats.total} realizada(s)
          </p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Avaliação Final</span>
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
          <p className="text-[11px] text-slate-500">{stats.postCount} concluída(s)</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Atividades</span>
            <Gamepad2 className="w-4 h-4 text-[#F97316]" />
          </div>
          <p className="text-2xl font-black text-[#0F172A]">{stats.totalSessions}</p>
          <p className="text-[11px] text-slate-500">Partidas jogadas no app</p>
        </div>
      </div>

      {/* Busca e Filtros */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs no-print">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por apelido ou código..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-[#0F172A] outline-none focus:border-[#4F46E5]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'sem_pre', label: 'Início' },
            { id: 'em_treino', label: 'Praticando' },
            { id: 'completo', label: 'Concluído' },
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

      {/* Cards dos Perfis */}
      {filteredProfiles.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 no-print">
          {filteredProfiles.map((profile) => {
            const pre = profile.preTestResult;
            const post = profile.postTestResult;
            const label = profile.nickname || profile.accessCode;

            return (
              <div
                key={profile.id}
                className="bg-white rounded-3xl border border-slate-200 shadow-2xs hover:shadow-md transition-all p-5 flex flex-col justify-between space-y-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-2xl shrink-0">
                      {profile.avatarIcon || '🦁'}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-[#0F172A]">{label}</h3>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(profile.accessCode, `code-${profile.id}`)}
                          title="Copiar código"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-[#4F46E5] font-mono text-[11px] font-extrabold transition-colors"
                        >
                          <span>{profile.accessCode}</span>
                          {copiedKey === `code-${profile.id}` ? (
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
                        <span>{profile.totalSessionsPlayed} atividade(s)</span>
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
                      ? 'Jornada Concluída'
                      : pre
                      ? 'Praticando'
                      : 'Aguardando Início'}
                  </span>
                </div>

                {/* Comparativo Avaliação Inicial × Final */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F8FAFC] p-3.5 rounded-2xl border border-slate-200/80">
                  {[
                    {
                      label: 'Geral',
                      preVal: pre?.overallAccuracyPct,
                      postVal: post?.overallAccuracyPct,
                    },
                    {
                      label: 'Reconhecer',
                      preVal: pre?.recognitionAccuracyPct,
                      postVal: post?.recognitionAccuracyPct,
                    },
                    {
                      label: 'Fazer na Câmera',
                      preVal: pre?.productionAccuracyPct,
                      postVal: post?.productionAccuracyPct,
                    },
                  ].map((metric) => (
                    <div
                      key={metric.label}
                      className="bg-white p-3 rounded-xl border border-slate-200/70 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          {metric.label}
                        </span>
                        <DeltaBadge pre={metric.preVal} post={metric.postVal} />
                      </div>

                      <div className="flex items-baseline justify-between text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Início</span>
                          <strong className="text-slate-700">
                            {typeof metric.preVal === 'number' ? `${metric.preVal}%` : '—'}
                          </strong>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 block">Final</span>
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

                {/* Ações do Card */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Atualizado em {formatDateBr(profile.lastSyncedAt || profile.updatedAt)}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShareProfile(profile)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 text-slate-700 hover:text-[#4F46E5] text-xs font-bold transition-all"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Compartilhar</span>
                    </button>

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
                            <span>Liberar Fase 10</span>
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
                      <span>Ver Evolução</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3 no-print">
          <Sparkles className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-[#0F172A]">
            {profiles.length === 0
              ? 'Nenhum perfil cadastrado ainda'
              : 'Nenhum perfil encontrado com esses filtros'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Crie um perfil para gerar o código <span className="font-mono font-bold">GRIM-XXXX</span>{' '}
            ou clique em <strong>Adicionar por Código</strong> para acompanhar um perfil compartilhado
            com você.
          </p>
        </div>
      )}

      {/* MODAL: COMPARTILHAR PERFIL DO ALUNO */}
      {shareProfile && (
        <div
          onClick={() => setShareProfile(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs no-print"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-5"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-xl">
                  {shareProfile.avatarIcon || '🦁'}
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    Compartilhar {shareProfile.nickname || shareProfile.accessCode}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Envie para outro responsável, professor ou terapeuta acompanhar juntos.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareProfile(null)}
                aria-label="Fechar"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Código em Destaque */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  Código de Compartilhamento
                </span>
                <span className="text-xl font-mono font-black text-[#4F46E5] tracking-wider">
                  {shareProfile.accessCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard(shareProfile.accessCode, 'modal-code')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                {copiedKey === 'modal-code' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
            </div>

            {/* Link Direto */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Link direto de acompanhamento
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareLink}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-600 outline-none"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(shareLink, 'modal-link')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-xs font-bold shrink-0"
                >
                  {copiedKey === 'modal-link' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Copiar Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* WhatsApp + Dica */}
            <div className="space-y-3 pt-1">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Enviar pelo WhatsApp</span>
              </a>

              <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                Quem abrir o link entra na própria conta GrimCoach e já visualiza a evolução. Você
                também pode gerar um PDF dentro de <strong>Ver Evolução</strong>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CRIAR NOVO PERFIL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs no-print">
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-5"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Novo Perfil</h3>
                <p className="text-xs text-slate-500">
                  Escolha um apelido e um avatar para conectar ao aplicativo.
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

            <form onSubmit={handleCreateProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Apelido ou Código *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={newNickname}
                  onChange={(e) => setNewNickname(e.target.value)}
                  placeholder="Ex.: Leãozinho ou Aluno 01"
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
                  {isCreating ? 'Criando...' : 'Criar e Gerar Código'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADICIONAR POR CÓDIGO */}
      {isLinkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs no-print">
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-5"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Adicionar Perfil por Código</h3>
                <p className="text-xs text-slate-500">
                  Informe o código recebido ou exibido no aplicativo para acompanhar a evolução.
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
                <label className="text-xs font-bold text-slate-700 block">Código *</label>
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
                  {isLinking ? 'Adicionando...' : 'Confirmar e Acompanhar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DETALHES DA EVOLUÇÃO + IMPRIMIR PDF */}
      {selectedProfile && (
        <div
          onClick={() => setSelectedProfile(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs print-modal-wrapper"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] print-report-card"
          >
            {/* Topo do Modal */}
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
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
                    Nível {selectedProfile.playerLevel} • {selectedProfile.totalSessionsPlayed}{' '}
                    atividade(s) realizada(s)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => setShareProfile(selectedProfile)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Compartilhar</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-xs font-bold text-white"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProfile(null)}
                  aria-label="Fechar"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Abas */}
            <div className="px-6 pt-3 border-b border-slate-100 flex items-center gap-2 text-xs font-bold no-print">
              {[
                { id: 'comparativo', label: 'Resumo da Evolução' },
                { id: 'tentativas', label: 'Detalhes das Avaliações' },
                { id: 'sessoes', label: `Atividades (${detailSessions.length})` },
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

            {/* Conteúdo */}
            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {detailLoading ? (
                <div className="py-12 text-center text-xs font-bold text-slate-400 flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Carregando histórico...</span>
                </div>
              ) : detailTab === 'comparativo' ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { title: 'Avaliação Inicial', data: activePreTest },
                      { title: 'Avaliação Final (Fase 10)', data: activePostTest },
                    ].map((block) => (
                      <div
                        key={block.title}
                        className="p-5 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-extrabold text-[#0F172A]">{block.title}</h4>
                          <span className="text-[11px] font-bold text-slate-400">
                            {block.data ? 'Concluída' : 'Aguardando'}
                          </span>
                        </div>

                        {block.data ? (
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                Aproveitamento Geral
                              </span>
                              <strong className="text-xl font-black text-[#4F46E5]">
                                {block.data.overallAccuracyPct}%
                              </strong>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                Duração
                              </span>
                              <strong className="text-xl font-black text-[#0F172A]">
                                {block.data.totalDurationSeconds}s
                              </strong>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                Reconhecer Expressões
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
                                Fazer na Câmera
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
                              Realizada em: <strong>{formatDateBr(block.data.finishedAt)}</strong>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500 py-4">
                            Esta avaliação ainda não foi realizada no aplicativo.
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {activePreTest && activePostTest && (
                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div className="space-y-0.5">
                        <span className="font-extrabold text-emerald-900 block">
                          Evolução entre a Avaliação Inicial e a Final
                        </span>
                        <span className="text-emerald-800">
                          Comparação direta do progresso ao longo das atividades.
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
                          <span className="text-[10px] text-slate-400 block">Reconhecer</span>
                          <DeltaBadge
                            pre={activePreTest.recognitionAccuracyPct}
                            post={activePostTest.recognitionAccuracyPct}
                          />
                        </div>
                        <div className="bg-white px-3 py-2 rounded-xl border border-emerald-200">
                          <span className="text-[10px] text-slate-400 block">Câmera</span>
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
                    { label: 'Avaliação Inicial', data: activePreTest },
                    { label: 'Avaliação Final', data: activePostTest },
                  ]
                    .filter((b) => Boolean(b.data))
                    .map((block) => (
                      <div key={block.label} className="space-y-3">
                        <h4 className="text-sm font-extrabold text-[#0F172A]">{block.label}</h4>

                        {block.data?.recognitionTrials && block.data.recognitionTrials.length > 0 && (
                          <div className="overflow-x-auto rounded-2xl border border-slate-200">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-[#F8FAFC] text-[10px] uppercase text-slate-500 border-b border-slate-200">
                                <tr>
                                  <th className="px-3 py-2">#</th>
                                  <th className="px-3 py-2">Atividade</th>
                                  <th className="px-3 py-2">Esperado</th>
                                  <th className="px-3 py-2">Escolhido</th>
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
                                        {t.isCorrect ? 'Acertou' : 'Errou'}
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
                                  <th className="px-3 py-2">Expressão na Câmera</th>
                                  <th className="px-3 py-2">Emoção</th>
                                  {isSpecialist && <th className="px-3 py-2">Confiança</th>}
                                  <th className="px-3 py-2">Tempo</th>
                                  <th className="px-3 py-2">Resultado</th>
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
                                    {isSpecialist && (
                                      <td className="px-3 py-2 font-mono">
                                        {Math.round((t.peakConfidence || 0) * 100)}%
                                      </td>
                                    )}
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
                                        {t.success
                                          ? 'Conseguiu'
                                          : t.skipped
                                          ? 'Pulou'
                                          : 'Em treino'}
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
                      Nenhuma avaliação registrada ainda para este perfil.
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
                            <th className="px-3 py-2.5">Atividade</th>
                            <th className="px-3 py-2.5">Dificuldade</th>
                            <th className="px-3 py-2.5">Acertos</th>
                            <th className="px-3 py-2.5">Tempo</th>
                            <th className="px-3 py-2.5">Estrelas</th>
                            <th className="px-3 py-2.5">Data</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {detailSessions.map((s, idx) => (
                            <tr key={s.clientEventId || s.id || idx} className="hover:bg-slate-50">
                              <td className="px-3 py-2.5 font-bold text-[#0F172A]">
                                {PHASE_NAMES[s.phaseId] || `Fase ${s.phaseId}`}
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-[#4F46E5] text-[10px] font-bold">
                                  {getDifficultyDefinition(s.level).clinicalDifficulty}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 font-extrabold text-emerald-700">
                                {Math.round(s.accuracyPercentage)}%
                              </td>
                              <td className="px-3 py-2.5 font-mono">{s.totalTimeSeconds}s</td>
                              <td className="px-3 py-2.5 font-semibold">
                                {'⭐'.repeat(Math.max(1, Math.min(3, s.starsRating || 1)))} • +
                                {s.pointsEarned} pts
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
                      Nenhuma atividade realizada ainda.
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
