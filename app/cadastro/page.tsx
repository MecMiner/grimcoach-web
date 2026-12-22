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
  const rawNext = typeof params.next === 'string' ? params.next : '';

  return <CadastroClient nextPath={rawNext} />;
}
