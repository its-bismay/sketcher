import { notFound } from 'next/navigation';
import { readyDatabase } from '@/lib/db/client';
import { sharedFile, publicFile } from '@/lib/db/files';
import Workspace from '@/components/workspace/workspace';
export const metadata = { title: 'Shared design — Sketcher', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function SharePage({ params }) {
  const file = await sharedFile(await readyDatabase(), (await params).shareId);
  if (!file) notFound();
  return <Workspace initialFile={publicFile(file)} readOnly/>;
}
