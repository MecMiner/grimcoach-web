import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Award, ArrowRight, KeyRound, Smartphone } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import ClinicalAnalyticsDashboard from '@/components/ClinicalAnalyticsDashboard';
import { getServerAccessToken, getServerSession, isSpecialistRole } from '@/lib/session';
import { listProfilesFromMainApi, MainApiError } from '@/lib/main-api';
import { ChildProfileData } from '@/types';

export const dynamic = 'force-dynamic';

export default async function AppPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login?next=/app');
  }

  const specialist = isSpecialistRole(session.role);
  const accessToken = await getServerAccessToken();

  let initialProfiles: ChildProfileData[] = [];
  let initialError: string | null = null;

  if (session.authSource === 'main_api' && accessToken) {
    try {
      initialProfiles = await listProfilesFromMainApi(accessToken);
    } catch (err) {
      initialError =
        err instanceof MainApiError
          ? err.message
          : 'Não foi possível carregar os dados clínicos da grimcoach-api.';
    }
  }

  const firstName = session.name.split(/\s+/)[0] || session.name;

  return (
    <main className="min-h-screen bg-[#F8FAFC]">
      <PortalHeader initialUser={session} activeArea="app" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Banner de Boas-Vindas */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                {specialist ? 'Painel Clínico & Pesquisa' : 'Painel do Responsável'}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] tracking-tight">
              Olá, {firstName}!
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
              {specialist
                ? 'Acompanhe os resultados anônimos de pré-teste, pós-teste e sessões de treino de todos os participantes do estudo, ou acesse a curadoria de expressões FACS.'
                : 'Crie ou vincule o perfil anônimo da criança (código GRIM-XXXX) para acompanhar a evolução do pré-teste ao pós-teste.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            {specialist && (
              <Link
                href="/especialista"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#4F46E5] border border-indigo-200 text-xs font-bold transition-colors"
              >
                <Award className="w-4 h-4" />
                <span>Curadoria FACS de Imagens</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
            <Link
              href="/#baixar-app"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold transition-colors"
            >
              <Smartphone className="w-4 h-4 text-[#10B981]" />
              <span>Baixar App Mobile</span>
            </Link>
          </div>
        </div>

        {/* Painel Completo de Análise Pré/Pós-teste & Sessões (Anônimo) */}
        <ClinicalAnalyticsDashboard
          initialProfiles={initialProfiles}
          initialError={initialError}
          isSpecialist={specialist}
          isDevLocal={session.authSource === 'dev_local'}
        />

        {/* Atalhos Úteis */}
        {!specialist && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#10B981]">
                  <Smartphone className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Como usar no Aplicativo Android
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Gere o código anônimo <span className="font-mono font-bold">GRIM-XXXX</span>{' '}
                  acima e insira-o no aplicativo mobile GrimCoach. O jogo funciona 100% offline e
                  sincroniza pré-teste, fases e pós-teste assim que conectar à internet.
                </p>
              </div>
              <Link
                href="/#baixar-app"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#10B981] hover:underline"
              >
                <span>Ir para a seção de download do aplicativo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center text-[#F97316]">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Enviou um vídeo como voluntário?
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Use a chave de acesso recebida por e-mail para revisar e autorizar ou descartar
                  os recortes faciais extraídos do seu vídeo.
                </p>
              </div>
              <Link
                href="/login?modo=colaborador"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F97316] hover:underline"
              >
                <span>Acessar revisão por chave</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
