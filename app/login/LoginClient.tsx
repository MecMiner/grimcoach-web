'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  KeyRound,
  Mail,
  Lock,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  User,
  HeartHandshake,
  Info,
} from 'lucide-react';
import Logo from '@/components/Logo';

interface LoginClientProps {
  initialKey?: string;
  initialMode?: string;
  nextPath?: string;
  sessionExpired?: boolean;
}

function getSafeRedirect(candidate: string | undefined, fallback: string): string {
  if (!candidate) return fallback;
  // Evita Open Redirect: aceita apenas caminhos relativos internos começando com "/" e nunca "//"
  if (candidate.startsWith('/') && !candidate.startsWith('//')) {
    return candidate;
  }
  return fallback;
}

export default function LoginClient({
  initialKey = '',
  initialMode = '',
  nextPath = '',
  sessionExpired = false,
}: LoginClientProps) {
  const router = useRouter();

  const [authMode, setAuthMode] = useState<'user' | 'collaborator'>(
    initialKey || initialMode === 'colaborador' ? 'collaborator' : 'user'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accessKey, setAccessKey] = useState(initialKey);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showRecoveryHint, setShowRecoveryHint] = useState(false);

  const handleUserLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMessage('Por favor, preencha seu e-mail e sua senha.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(data?.error || 'E-mail ou senha inválidos. Tente novamente.');
        setIsLoading(false);
        return;
      }

      const defaultDest = typeof data?.redirectTo === 'string' ? data.redirectTo : '/app';
      const destination = getSafeRedirect(nextPath, defaultDest);
      router.push(destination);
      router.refresh();
    } catch {
      setErrorMessage('Falha na comunicação com o servidor de autenticação.');
      setIsLoading(false);
    }
  };

  const handleCollaboratorLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanKey = accessKey.trim();
    if (!cleanKey) {
      setErrorMessage('Por favor, insira a sua chave de acesso.');
      return;
    }

    setIsLoading(true);
    router.push(`/colaborador?chave=${encodeURIComponent(cleanKey)}`);
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[550px] bg-indigo-200/30 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="absolute bottom-10 right-10 w-64 h-64 bg-orange-200/20 rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Logo />

        <h1 className="mt-6 text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
          Entrar no GrimCoach
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
          Acesse sua conta ou revise suas imagens com chave de colaborador
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-8 px-6 sm:px-10 rounded-3xl shadow-xl border border-slate-200/90 space-y-6">
          {/* Seletor de Tipo de Acesso */}
          <div className="grid grid-cols-2 p-1.5 bg-slate-100/80 rounded-2xl gap-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('user');
                setErrorMessage(null);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                authMode === 'user'
                  ? 'bg-white text-[#4F46E5] shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <User className="w-4 h-4" />
              <span>Minha Conta</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthMode('collaborator');
                setErrorMessage(null);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                authMode === 'collaborator'
                  ? 'bg-white text-[#F97316] shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Colaborador</span>
            </button>
          </div>

          {sessionExpired && !errorMessage && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-800 font-medium">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Sua sessão foi encerrada automaticamente por segurança ou inatividade. Entre
                novamente para continuar.
              </span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-xs text-rose-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* FORMA 1: LOGIN DE CONTA (Especialista / Responsável via grimcoach-api) */}
          {authMode === 'user' && (
            <form onSubmit={handleUserLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-xs font-bold text-slate-700">
                  E-mail
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@exemplo.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-xs font-bold text-slate-700">
                    Senha
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowRecoveryHint((prev) => !prev)}
                    className="text-[11px] font-semibold text-[#4F46E5] hover:underline"
                  >
                    Esqueceu a senha?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-all"
                  />
                </div>
              </div>

              {showRecoveryHint && (
                <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 text-[11px] text-indigo-900 flex items-start gap-2">
                  <Info className="w-4 h-4 text-[#4F46E5] shrink-0 mt-0.5" />
                  <span>
                    Para redefinir sua senha de especialista ou responsável, solicite à coordenação
                    do projeto GrimCoach ou utilize a opção de recuperação no aplicativo mobile.
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white bg-[#4F46E5] hover:bg-indigo-700 shadow-md shadow-indigo-500/25 active:scale-95 disabled:opacity-60 transition-all flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <span>Entrando...</span>
                ) : (
                  <>
                    <span>Entrar no GrimCoach</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="pt-2 text-center text-xs text-slate-500">
                Ainda não tem conta?{' '}
                <Link
                  href={nextPath ? `/cadastro?next=${encodeURIComponent(nextPath)}` : '/cadastro'}
                  className="font-bold text-[#4F46E5] hover:underline"
                >
                  Criar conta
                </Link>
              </div>
            </form>
          )}

          {/* FORMA 2: ACESSO DE COLABORADOR (Access Key) */}
          {authMode === 'collaborator' && (
            <form onSubmit={handleCollaboratorLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="access-key" className="block text-xs font-bold text-slate-700">
                  Chave de Acesso (Access Key)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    id="access-key"
                    type="text"
                    required
                    value={accessKey}
                    onChange={(e) => setAccessKey(e.target.value)}
                    placeholder="Cole a chave recebida por e-mail"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/20 font-mono text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-all"
                  />
                </div>
                <p className="text-[11px] text-slate-500 pt-1 leading-relaxed">
                  Insira a chave recebida no seu e-mail após o processamento do vídeo de expressão.
                </p>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white bg-[#F97316] hover:bg-orange-600 shadow-md shadow-[#F97316]/25 active:scale-95 disabled:opacity-60 transition-all flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <span>Carregando suas imagens...</span>
                ) : (
                  <>
                    <span>Revisar Minhas Imagens</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-xs text-amber-800 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Use sua chave para conferir as fotos geradas do seu vídeo e escolher quais deseja
                  autorizar.
                </span>
              </div>
            </form>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            <Link href="/termos" className="hover:text-[#4F46E5] transition-colors">
              Termos de Licença e Privacidade
            </Link>
          </div>
        </div>

        <div className="text-center mt-6">
          <Link
            href="/"
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
          >
            ← Voltar para a página inicial
          </Link>
        </div>
      </div>
    </main>
  );
}
