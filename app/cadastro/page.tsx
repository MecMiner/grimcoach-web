import { redirect } from 'next/navigation';
import { getServerSession, isSpecialistRole } from '@/lib/session';
import CadastroClient from './CadastroClient';

export const dynamic = 'force-dynamic';

export default async function CadastroPage() {
  const session = await getServerSession();
  if (session) {
    redirect(isSpecialistRole(session.role) ? '/especialista' : '/app');
  }

  return <CadastroClient />;
}
