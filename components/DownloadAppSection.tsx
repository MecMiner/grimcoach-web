'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  HeartHandshake,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserPlus,
  WifiOff,
} from 'lucide-react';

interface DownloadAppSectionProps {
  onOpenContributeModal?: () => void;
}

export const DownloadAppSection: React.FC<DownloadAppSectionProps> = ({
  onOpenContributeModal,
}) => {
  const apkUrl = (process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL || '').trim();
  const apkVersion = (process.env.NEXT_PUBLIC_APK_VERSION || '1.0.0-beta').trim();
  const isBuildAvailable = Boolean(apkUrl);

  return (
    <section
      id="baixar-app"
      className="py-20 lg:py-24 bg-white border-t border-slate-200/80 relative overflow-hidden"
    >
      <div className="absolute -top-24 right-0 w-96 h-96 bg-indigo-100/50 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 left-0 w-80 h-80 bg-emerald-100/40 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Coluna Esquerda: Venha saber mais sobre nós */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#10B981] uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Venha saber mais sobre nós</span>
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight leading-tight">
              Leve o <span className="text-[#4F46E5]">GrimCoach</span> para o dia a dia com o
              aplicativo mobile.
            </h2>

            <p className="text-base text-slate-600 leading-relaxed">
              O GrimCoach é uma iniciativa acadêmica e tecnológica voltada à habilitação
              socioemocional no Transtorno do Espectro Autista (TEA). Tudo é conduzido como um{' '}
              <strong>estudo anônimo</strong>: as crianças participam identificadas apenas por{' '}
              <strong>apelido ou código (`GRIM-XXXX`)</strong>, protegendo sua privacidade do
              pré-teste ao pós-teste.
            </p>

            {/* 3 Passos para Responsáveis e Profissionais */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/90 space-y-1.5">
                <span className="text-[11px] font-black text-[#4F46E5] font-mono">PASSO 01</span>
                <h3 className="text-sm font-bold text-[#0F172A]">Crie sua conta</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Cadastre-se como responsável ou profissional e gere o código anônimo{' '}
                  <span className="font-mono font-semibold">GRIM-XXXX</span>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/90 space-y-1.5">
                <span className="text-[11px] font-black text-[#10B981] font-mono">PASSO 02</span>
                <h3 className="text-sm font-bold text-[#0F172A]">Instale o App Android</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Jogue as 10 fases com reconhecimento facial MediaPipe FACS — funciona 100% offline.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/90 space-y-1.5">
                <span className="text-[11px] font-black text-[#F97316] font-mono">PASSO 03</span>
                <h3 className="text-sm font-bold text-[#0F172A]">Acompanhe a evolução</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Visualize comparativos de Pré-teste × Pós-teste e sessões direto no portal web.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/cadastro"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-bold shadow-md shadow-indigo-500/20 active:scale-95 transition-all"
              >
                <UserPlus className="w-4 h-4" />
                <span>Criar Conta (Responsável ou Profissional)</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              {onOpenContributeModal && (
                <button
                  type="button"
                  onClick={onOpenContributeModal}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-[#4F46E5] border border-indigo-200 text-sm font-bold transition-all active:scale-95"
                >
                  <HeartHandshake className="w-4 h-4" />
                  <span>Contribuir com Expressões</span>
                </button>
              )}
            </div>
          </div>

          {/* Coluna Direita: Card de Download do Aplicativo Android (APK) */}
          <div className="lg:col-span-5">
            <div className="bg-gradient-to-br from-[#0F172A] via-slate-900 to-indigo-950 text-white rounded-3xl p-7 sm:p-8 shadow-2xl border border-slate-800 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
                    <Smartphone className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300 block">
                      Aplicativo Mobile • Android
                    </span>
                    <h3 className="text-xl font-black tracking-tight">GrimCoach App</h3>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-mono font-bold text-emerald-300">
                  v{apkVersion}
                </span>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-300">
                <li className="flex items-center gap-2.5">
                  <WifiOff className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    <strong className="text-white">Offline-First:</strong> pré-teste, fases 1–9 e
                    loja funcionam sem internet com sincronização automática.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span>
                    <strong className="text-white">Privacidade total:</strong> identificação por
                    apelido/numeração (`GRIM-XXXX`) e câmera processada localmente.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    <strong className="text-white">Protocolo clínico completo:</strong> pré-teste,
                    progressão por níveis (N1–N4) e pós-teste na Fase 10.
                  </span>
                </li>
              </ul>

              {isBuildAvailable ? (
                <a
                  href={apkUrl}
                  download
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#10B981] hover:bg-emerald-500 text-white text-sm font-extrabold shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2.5 transition-all active:scale-95"
                >
                  <Download className="w-5 h-5" />
                  <span>Baixar Aplicativo Android (APK)</span>
                </a>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled
                    className="w-full py-3.5 px-5 rounded-2xl bg-slate-800 border border-slate-700 text-slate-300 text-sm font-bold flex items-center justify-center gap-2.5 cursor-not-allowed"
                  >
                    <Clock className="w-4 h-4 text-amber-400" />
                    <span>Download APK disponível após o build</span>
                  </button>
                  <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                    O pacote Android (APK) está sendo finalizado. Você já pode{' '}
                    <Link href="/cadastro" className="text-indigo-300 font-bold hover:underline">
                      criar sua conta
                    </Link>{' '}
                    e gerar o código anônimo agora mesmo.
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                <span>Requisitos: Android 10+ • Câmera frontal</span>
                <Link href="/login" className="text-white font-bold hover:text-indigo-300">
                  Já tenho conta →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
