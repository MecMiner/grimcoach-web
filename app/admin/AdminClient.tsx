'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  Mail,
  Shield,
  User,
  UserPlus,
} from 'lucide-react';

interface CreatedSpecialistRecord {
  id: string;
  name: string;
  email: string;
  institution?: string;
  initialPassword: string;
}

function generateStrongPassword(length = 14): string {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (v) => charset[v % charset.length]).join('');
}

export default function AdminClient() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [institution, setInstitution] = useState('');
  const [password, setPassword] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdList, setCreatedList] = useState<CreatedSpecialistRecord[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleGeneratePassword = () => {
    setPassword(generateStrongPassword());
  };

  const handleCreateSpecialist = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (name.trim().length < 2) {
      setErrorMessage('Informe o nome do especialista.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('A senha inicial deve ter pelo menos 8 caracteres.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/specialists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          institution: institution.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(data?.error || 'Não foi possível criar a conta do especialista.');
        setIsSubmitting(false);
        return;
      }

      const spec = data.specialist as {
        id: string;
        name: string;
        email: string;
        institution?: string;
      };

      setCreatedList((prev) => [
        {
          id: spec.id,
          name: spec.name,
          email: spec.email,
          institution: spec.institution,
          initialPassword: password,
        },
        ...prev,
      ]);

      setName('');
      setEmail('');
      setInstitution('');
      setPassword('');
    } catch {
      setErrorMessage('Falha de comunicação com o servidor.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCredentials = async (item: CreatedSpecialistRecord) => {
    const text = `Acesso GrimCoach (Especialista)\nE-mail: ${item.email}\nSenha inicial: ${item.initialPassword}\nLogin: https://www.grimcoach.com.br/login`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignora se clipboard indisponível
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-2">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-[11px] font-extrabold text-[#4F46E5] uppercase tracking-wider">
          <Shield className="w-3.5 h-3.5" />
          <span>Administração Exclusiva</span>
        </div>
        <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">
          Criar Conta de Especialista
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Apenas o administrador pode cadastrar avaliadores FACS e pesquisadores autorizados.
        </p>
      </div>

      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-5">
        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-xs text-rose-700 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleCreateSpecialist} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="spec-name" className="block text-xs font-bold text-slate-700">
                Nome completo *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="spec-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Dra. Ana Costa"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-sm text-[#0F172A] outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="spec-email" className="block text-xs font-bold text-slate-700">
                E-mail *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="spec-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="especialista@instituicao.br"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-sm text-[#0F172A] outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="spec-inst" className="block text-xs font-bold text-slate-700">
                Instituição (opcional)
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="spec-inst"
                  type="text"
                  maxLength={120}
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Ex.: UFMS"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 text-sm text-[#0F172A] outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="spec-pass" className="block text-xs font-bold text-slate-700">
                  Senha inicial *
                </label>
                <button
                  type="button"
                  onClick={handleGeneratePassword}
                  className="text-[11px] font-bold text-[#4F46E5] hover:underline inline-flex items-center gap-1"
                >
                  <KeyRound className="w-3 h-3" />
                  <span>Gerar senha forte</span>
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="spec-pass"
                  type="text"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mín. 8 caracteres"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/20 font-mono text-sm text-[#0F172A] outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-indigo-500/20 active:scale-95 transition-all"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isSubmitting ? 'Cadastrando...' : 'Criar Especialista'}</span>
            </button>
          </div>
        </form>
      </div>

      {createdList.length > 0 && (
        <div className="bg-white p-6 rounded-3xl border border-emerald-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-emerald-800 text-sm font-bold">
            <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
            <span>Especialistas criados nesta sessão</span>
          </div>
          <div className="space-y-2.5">
            {createdList.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-bold text-[#0F172A]">{item.name}</p>
                  <p className="text-slate-500">
                    {item.email} • Senha:{' '}
                    <span className="font-mono font-bold text-[#4F46E5]">
                      {item.initialPassword}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCredentials(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 font-bold text-slate-700 self-start sm:self-auto"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar credenciais</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
