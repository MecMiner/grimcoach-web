'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Building2,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import Logo from '@/components/Logo';

interface CadastroClientProps {
  initialType?: 'parent' | 'specialist';
}

export default function CadastroClient({ initialType = 'parent' }: CadastroClientProps) {
  const router = useRouter();

  const [accountType, setAccountType] = useState<'parent' | 'specialist'>(initialType);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [institution, setInstitution] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (name.trim().length < 2) {
      setErrorMessage('Informe seu nome (mínimo 2 caracteres).');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('As senhas digitadas não conferem.');
      return;
    }

    if (accountType === 'specialist' && !inviteCode.trim()) {
      setErrorMessage('Informe o código institucional fornecido pela coordenação do estudo.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          institution: institution.trim(),
          accountType,
          inviteCode: accountType === 'specialist' ? inviteCode.trim() : undefined,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(data?.error || 'Não foi possível concluir o cadastro.');
        setIsLoading(false);
        return;
      }

      const destination = typeof data?.redirectTo === 'string' ? data.redirectTo : '/app';
      router.push(destination);
      router.refresh();
    } catch {
      setErrorMessage('Falha de comunicação com o servidor. Verifique sua conexão.');
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-10 sm:px-6 lg:px-8 relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[550px] bg-indigo-200/30 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="absolute bottom-10 right-10 w-64 h-64 bg-emerald-200/20 rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="sm:mx-auto sm:w-full sm:max-w-lg text-center">
        <Logo />

        <h1 className="mt-5 text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
          Criar conta no GrimCoach
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
          Cadastre-se como responsável ou profissional para acompanhar pré/pós-testes e evoluções
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-lg px-4 sm:px-0">
        <div className="bg-white py-8 px-6 sm:px-9 rounded-3xl shadow-xl border border-slate-200/90 space-y-6">
          {/* Seletor de Tipo de Conta */}
          <div className="grid grid-cols-2 p-1.5 bg-slate-100/80 rounded-2xl gap-1">
            <button
              type="button"
              onClick={() => {
                setAccountType('parent');
                setErrorMessage(null);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                accountType === 'parent'
                  ? 'bg-white text-[#10B981] shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Responsável</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAccountType('specialist');
                setErrorMessage(null);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                accountType === 'specialist'
                  ? 'bg-white text-[#4F46E5] shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>Profissional / FACS</span>
            </button>
          </div>

          {/* Nota de Estudo Anônimo */}
          <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-200/80 text-xs text-indigo-900 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#4F46E5] shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong>Estudo anônimo (LGPD):</strong> este cadastro é exclusivo do adulto responsável
              ou profissional. As crianças participantes são registradas apenas por{' '}
              <strong>apelido ou numeração/código (`GRIM-XXXX`)</strong>.
            </div>
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-xs text-rose-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-name" className="block text-xs font-bold text-slate-700">
                {accountType === 'specialist'
                  ? 'Nome do profissional / pesquisador *'
                  : 'Nome ou apelido do responsável *'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    accountType === 'specialist' ? 'Ex.: Dra. Ana Silva' : 'Ex.: Maria (Responsável)'
                  }
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="block text-xs font-bold text-slate-700">
                E-mail *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="reg-email"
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
              <label htmlFor="reg-institution" className="block text-xs font-bold text-slate-700">
                {accountType === 'specialist'
                  ? 'Instituição / Clínica / Universidade'
                  : 'Clínica ou escola de acompanhamento (opcional)'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Building2 className="w-4 h-4" />
                </div>
                <input
                  id="reg-institution"
                  type="text"
                  maxLength={120}
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Ex.: UFMS • Núcleo de Pesquisa TEA"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-all"
                />
              </div>
            </div>

            {accountType === 'specialist' && (
              <div className="space-y-1.5">
                <label htmlFor="reg-invite" className="block text-xs font-bold text-slate-700">
                  Código Institucional do Profissional *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    id="reg-invite"
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="Código fornecido pela coordenação"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50/30 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 font-mono text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-all"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Garante que apenas profissionais autorizados acessem o painel clínico agregado e a
                  auditoria FACS.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="reg-password" className="block text-xs font-bold text-slate-700">
                  Senha (mín. 6 caracteres) *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="reg-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-confirm" className="block text-xs font-bold text-slate-700">
                  Confirmar senha *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="reg-confirm"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className={`w-full py-3 px-4 rounded-xl text-xs font-bold text-white shadow-md active:scale-95 disabled:opacity-60 transition-all flex items-center justify-center gap-2 ${
                accountType === 'specialist'
                  ? 'bg-[#4F46E5] hover:bg-indigo-700 shadow-indigo-500/25'
                  : 'bg-[#10B981] hover:bg-emerald-600 shadow-emerald-500/25'
              }`}
            >
              {isLoading ? (
                <span>Criando conta...</span>
              ) : (
                <>
                  <span>
                    {accountType === 'specialist'
                      ? 'Criar Conta de Profissional'
                      : 'Criar Conta de Responsável'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
            Já possui uma conta?{' '}
            <Link href="/login" className="font-bold text-[#4F46E5] hover:underline">
              Entrar agora
            </Link>
          </div>
        </div>

        <div className="text-center mt-5">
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
