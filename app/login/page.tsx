import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getServerSession, isSpecialistRole } from '@/lib/session';
import LoginClient from './LoginClient';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const rawKey = typeof params.chave === 'string' ? params.chave : '';
  const rawMode = typeof params.modo === 'string' ? params.modo : '';
  const rawNext = typeof params.next === 'string' ? params.next : '';
  const sessionExpired = params.expired === '1';

  // Se já existe sessão autenticada e não veio chave de colaborador, redireciona direto
  if (!rawKey && rawMode !== 'colaborador') {
    const session = await getServerSession();
    if (session) {
      redirect(isSpecialistRole(session.role) ? '/especialista' : '/app');
    }
  }

  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-xs font-bold text-slate-400">
          Carregando acesso...
        </main>
      }
    >
      <LoginClient
        initialKey={rawKey}
        initialMode={rawMode}
        nextPath={rawNext}
        sessionExpired={sessionExpired}
      />
    </Suspense>
  );
}
