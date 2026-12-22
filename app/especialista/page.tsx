import { redirect } from 'next/navigation';
import PortalHeader from '@/components/PortalHeader';
import EspecialistaCuradoria from '@/components/EspecialistaCuradoria';
import { getServerSession, isSpecialistRole } from '@/lib/session';
import { checkMediaHealth, listCaptures, MediaApiError } from '@/lib/media-api';

export const dynamic = 'force-dynamic';

export default async function EspecialistaDashboardPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login?next=/especialista');
  }
  if (!isSpecialistRole(session.role)) {
    redirect('/app');
  }

  let initialData = null;
  let initialError: string | null = null;
  let mediaHealth = null;

  const [capturesResult, healthResult] = await Promise.allSettled([
    listCaptures({ limit: 24, offset: 0 }),
    checkMediaHealth(),
  ]);

  if (capturesResult.status === 'fulfilled') {
    initialData = capturesResult.value;
  } else {
    const err = capturesResult.reason;
    initialError =
      err instanceof MediaApiError
        ? err.detail
        : 'Não foi possível conectar à API de mídias (grimcoach-media-api).';
  }

  if (healthResult.status === 'fulfilled') {
    mediaHealth = healthResult.value;
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC]">
      <PortalHeader initialUser={session} activeArea="especialista" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <EspecialistaCuradoria
          initialData={initialData}
          initialError={initialError}
          mediaHealth={mediaHealth}
        />
      </div>
    </main>
  );
}
