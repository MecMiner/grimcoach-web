import { redirect } from 'next/navigation';
import PortalHeader from '@/components/PortalHeader';
import { getServerSession, isAdminRole } from '@/lib/session';
import AdminClient from './AdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login?next=/admin');
  }
  if (!isAdminRole(session.role)) {
    redirect('/app');
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC]">
      <PortalHeader initialUser={session} activeArea="admin" />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AdminClient />
      </div>
    </main>
  );
}
