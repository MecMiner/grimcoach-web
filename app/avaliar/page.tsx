import { redirect } from 'next/navigation';

export default async function AvaliarRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const rawKey = params.chave;
  const accessKey = typeof rawKey === 'string' ? rawKey.trim() : '';

  if (accessKey) {
    redirect(`/colaborador?chave=${encodeURIComponent(accessKey)}`);
  }
  redirect('/colaborador');
}
