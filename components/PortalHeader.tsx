'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Award, CheckCircle2, Edit3, LogOut, Smile, UserCheck, X, AlertCircle } from 'lucide-react';
import Logo from '@/components/Logo';
import { WebSessionUser } from '@/types';

interface PortalHeaderProps {
  initialUser: WebSessionUser;
  activeArea: 'especialista' | 'app' | 'admin';
}

export default function PortalHeader({ initialUser, activeArea }: PortalHeaderProps) {
  const router = useRouter();
  const [user, setUser] = useState<WebSessionUser>(initialUser);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [tempName, setTempName] = useState(user.name);
  const [tempInstitution, setTempInstitution] = useState(user.institution || '');
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const lastActivityRef = useRef<number>(0);
  const lastServerTouchRef = useRef<number>(0);
  const expiringRef = useRef<boolean>(false);

  // Monitora expiração absoluta e inatividade (idle timeout) no navegador
  useEffect(() => {
    const initialNow = Date.now();
    lastActivityRef.current = user.lastActivityAt || initialNow;
    lastServerTouchRef.current = initialNow;

    const idleLimitMs =
      typeof user.idleTimeoutMs === 'number' && user.idleTimeoutMs > 0
        ? user.idleTimeoutMs
        : 30 * 60 * 1000;
    const absoluteExpiresAt = user.expiresAt;

    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const forceExpireRedirect = async () => {
      if (expiringRef.current) return;
      expiringRef.current = true;
      try {
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch {
        // ignora falha de rede no logout automático
      }
      router.replace('/login?expired=1');
      router.refresh();
    };

    const checkSession = async () => {
      const now = Date.now();
      if (now >= absoluteExpiresAt || now - lastActivityRef.current >= idleLimitMs) {
        await forceExpireRedirect();
        return;
      }

      // Mantém o cookie sincronizado a cada 5 min apenas se houver atividade recente do usuário
      const ACTIVE_WINDOW_MS = 5 * 60 * 1000;
      if (
        now - lastActivityRef.current < ACTIVE_WINDOW_MS &&
        now - lastServerTouchRef.current >= ACTIVE_WINDOW_MS
      ) {
        lastServerTouchRef.current = now;
        try {
          const res = await fetch('/api/auth/me', { cache: 'no-store' });
          if (res.status === 401) {
            await forceExpireRedirect();
          }
        } catch {
          // ignora erro transitório de rede
        }
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkSession();
      }
    };

    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, markActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisibilityChange);

    const intervalId = window.setInterval(() => {
      void checkSession();
    }, 30_000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, markActivity));
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [router, user.expiresAt, user.idleTimeoutMs, user.lastActivityAt]);

  const isSpecialist = user.role === 'specialist' || user.role === 'admin';
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tempName, institution: tempInstitution }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Não foi possível atualizar o perfil.');
      }
      setUser(data.user as WebSessionUser);
      setIsProfileModalOpen(false);
      setFeedback({ type: 'ok', text: 'Dados da sessão atualizados.' });
      setTimeout(() => setFeedback(null), 3000);
      router.refresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao atualizar perfil.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
      router.refresh();
    }
  };

  return (
    <>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Logo showSubtitle={false} />
            <span className="h-5 w-px bg-slate-200 hidden sm:block" />
            <span
              className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider hidden sm:inline-flex items-center gap-1.5 ${
                isSpecialist
                  ? 'bg-indigo-50 text-[#4F46E5] border border-indigo-100'
                  : 'bg-emerald-50 text-[#10B981] border border-emerald-100'
              }`}
            >
              {isSpecialist ? (
                <>
                  <Award className="w-3.5 h-3.5" />
                  <span>{user.role === 'admin' ? 'Administrador FACS' : 'Especialista FACS'}</span>
                </>
              ) : (
                <>
                  <Smile className="w-3.5 h-3.5" />
                  <span>Responsável</span>
                </>
              )}
            </span>

            {isSpecialist && (
              <nav className="hidden md:flex items-center gap-1 text-xs font-bold">
                <Link
                  href="/app"
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    activeArea === 'app'
                      ? 'bg-indigo-50 text-[#4F46E5]'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Análise Pré/Pós-teste
                </Link>
                <Link
                  href="/especialista"
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    activeArea === 'especialista'
                      ? 'bg-indigo-50 text-[#4F46E5]'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Curadoria FACS
                </Link>
                {user.role === 'admin' && (
                  <Link
                    href="/admin"
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      activeArea === 'admin'
                        ? 'bg-indigo-50 text-[#4F46E5]'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Especialistas
                  </Link>
                )}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2.5">

            <button
              type="button"
              onClick={() => {
                setTempName(user.name);
                setTempInstitution(user.institution || '');
                setIsProfileModalOpen(true);
              }}
              className="flex items-center gap-2.5 p-1.5 sm:px-3 sm:py-1.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors text-left"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#4F46E5] to-indigo-500 text-white flex items-center justify-center font-black text-xs shadow-xs">
                {initials || 'GC'}
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                  <span className="truncate max-w-[140px]">{user.name}</span>
                  <Edit3 className="w-3 h-3 text-slate-400 shrink-0" />
                </div>
                <div className="text-[10px] text-slate-400 truncate max-w-[150px]">{user.email}</div>
              </div>
            </button>

            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-rose-600 px-3 py-2 rounded-xl hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isLoggingOut ? 'Saindo...' : 'Sair'}</span>
            </button>
          </div>
        </div>
      </header>

      {feedback && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span>{feedback.text}</span>
          </div>
        </div>
      )}

      {isProfileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#4F46E5]">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">Perfil da Sessão</h3>
                  <p className="text-[11px] text-slate-500">Assinatura usada nas auditorias FACS</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                aria-label="Fechar"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Nome completo</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={tempName}
                  onChange={(e) => setTempName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-[#0F172A] outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">E-mail (autenticado)</label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 cursor-not-allowed"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Instituição</label>
                <input
                  type="text"
                  value={tempInstitution}
                  onChange={(e) => setTempInstitution(e.target.value)}
                  placeholder="Ex.: UFMS • Laboratório de Tecnologia Assistiva"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-[#0F172A] outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 shadow-md shadow-indigo-500/20 active:scale-95 transition-all"
                >
                  {isSaving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
