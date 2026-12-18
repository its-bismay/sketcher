import { notFound } from 'next/navigation';
import { readyDatabase } from '@/lib/db/client';
import { sharedFile } from '@/lib/db/files';
import { Logo } from '@/components/layout/logo';
import { ThemeToggle } from '@/components/layout/theme-toggle';
export const metadata = { title: 'Shared design — Sketcher', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function SharePage({ params }) {
  const file = await sharedFile(await readyDatabase(), (await params).shareId);
  if (!file) notFound();
  return <div className="min-h-svh"><header className="flex items-center justify-between border-b px-5 py-3"><Logo/><ThemeToggle/></header><main className="mx-auto max-w-4xl px-6 py-12"><p className="text-sm text-muted-foreground">Shared · View only</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">{file.title}</h1><p className="mt-6 text-sm text-muted-foreground">The shared document and canvas viewer will be available in Phase 3.</p></main></div>;
}
