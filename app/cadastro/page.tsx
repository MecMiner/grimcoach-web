import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getServerSession, isSpecialistRole } from '@/lib/session';
import CadastroClient from './CadastroClient';

export const dynamic = 'force-dynamic';

export default async function CadastroPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getServerSession();
  if (session) {
    redirect(isSpecialistRole(session.role) ? '/especialista' : '/app');
  }

  const params = await searchParams;
  const rawType = typeof params.tipo === 'string' ? params.tipo : '';

  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-xs font-bold text-slate-400">
          Carregando cadastro...
        </main>
      }
    >
      <CadastroClient initialType={rawType === 'profissional' ? 'specialist' : 'parent'} />
    </Suspense>
  );
}
