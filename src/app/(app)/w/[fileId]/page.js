import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/auth/session';
import { readyDatabase } from '@/lib/db/client';
import { ownedFile } from '@/lib/db/files';
import { ApiError } from '@/lib/db/http';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Logo } from '@/components/layout/logo';
import { buttonVariants } from '@/components/ui/button';

export default async function WorkspacePage({ params }) {
  const session = await requireSession();
  let file;
  try { file = await ownedFile(await readyDatabase(), session.user.id, (await params).fileId); }
  catch (error) { if (error instanceof ApiError && error.status === 404) notFound(); throw error; }
  return <div className="flex min-h-svh flex-col"><header className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-3"><Logo/><h1 className="font-semibold">{file.title}</h1><ThemeToggle/></header><main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center"><h2 className="text-2xl font-semibold">Your file is ready</h2><p className="max-w-sm text-sm text-muted-foreground">The document and canvas editor will be added in the next phase.</p><Link href="/dashboard" className={buttonVariants({ variant: 'outline' })}>Back to dashboard</Link></main></div>;
}
