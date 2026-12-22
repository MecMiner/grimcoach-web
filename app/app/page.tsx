import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Award, ArrowRight, KeyRound, Smartphone, Users } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import EspecialistaCuradoria from '@/components/EspecialistaCuradoria';
import { getServerSession, isSpecialistRole } from '@/lib/session';
import { checkMediaHealth, listCaptures, MediaApiError } from '@/lib/media-api';

export const dynamic = 'force-dynamic';

export default async function AppPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login?next=/app');
  }

  const specialist = isSpecialistRole(session.role);

  let initialData = null;
  let initialError: string | null = null;
  let mediaHealth = null;

  if (specialist) {
    const [capturesResult, healthResult] = await Promise.allSettled([
      listCaptures({ limit: 24, offset: 0 }),
      checkMediaHealth(),
    ]);
    if (capturesResult.status === 'fulfilled') {
      initialData = capturesResult.value;
    } else {
      const err = capturesResult.reason;
      initialError =
        err instanceof MediaApiError
          ? err.detail
          : 'Não foi possível conectar à API de mídias (grimcoach-media-api).';
    }
    if (healthResult.status === 'fulfilled') {
      mediaHealth = healthResult.value;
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
                Painel do GrimCoach
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] tracking-tight">
              Olá, {firstName}!
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 max-w-xl">
              {specialist
                ? 'Você está autenticado como avaliador FACS. Valide os recortes faciais e libere as expressões para o aplicativo mobile logo abaixo.'
                : 'Acompanhe os perfis vinculados à sua conta e os códigos de acesso para o aplicativo mobile GrimCoach.'}
            </p>
          </div>

          {specialist && (
            <Link
              href="/especialista"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#4F46E5] border border-indigo-200 text-xs font-bold transition-colors self-start md:self-auto"
            >
              <Award className="w-4 h-4" />
              <span>Abrir Tela Cheia de Curadoria</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {/* Conteúdo por papel real autenticado */}
        {specialist ? (
          <EspecialistaCuradoria
            initialData={initialData}
            initialError={initialError}
            mediaHealth={mediaHealth}
          />
        ) : (
          <div className="space-y-6">
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <Users className="w-4 h-4 text-[#4F46E5]" />
                <span>Perfis Vinculados ({session.linkedProfiles.length})</span>
              </h2>

              {session.linkedProfiles.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {session.linkedProfiles.map((profile) => (
                    <div
                      key={profile.id}
                      className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-2xl">
                          {profile.avatarIcon || '🦁'}
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-[#0F172A]">
                            {profile.nickname || profile.name}
                          </h3>
                          <p className="text-xs text-slate-500">{profile.name}</p>
                        </div>
                      </div>

                      <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium">Código de vínculo:</span>
                        <span className="font-mono font-extrabold text-[#4F46E5]">
                          {profile.accessCode}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded-3xl p-6 border border-slate-200 text-xs text-slate-500">
                  Nenhum perfil de criança vinculado ainda. Crie ou vincule um perfil pelo aplicativo
                  mobile GrimCoach usando o código <span className="font-mono font-bold">GRIM-XXXX</span>.
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#10B981]">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    Treino Offline-First no Aplicativo Mobile
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    As fases de reconhecimento e imitação facial com MediaPipe FACS funcionam 100%
                    offline no aplicativo Android e sincronizam automaticamente quando há internet.
                  </p>
                </div>
                <Link
                  href="/#como-funciona"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#10B981] hover:underline"
                >
                  <span>Ver como funciona o treino</span>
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
                    Use sua chave de acesso recebida por e-mail para revisar e autorizar os recortes
                    faciais extraídos do seu vídeo.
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
          </div>
        )}
      </div>
    </main>
  );
}
