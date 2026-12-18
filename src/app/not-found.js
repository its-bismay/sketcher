import Link from 'next/link';
import { Logo } from '@/components/layout/logo';
import { buttonVariants } from '@/components/ui/button';

export default function NotFound(){
  return <main className="grid min-h-svh place-items-center p-6"><div className="flex max-w-sm flex-col items-center gap-5 text-center"><Logo/><h1 className="text-3xl font-semibold tracking-tight">Page not found</h1><p className="text-sm text-muted-foreground">This page or design might have been moved, deleted, or made private.</p><Link href="/" className={buttonVariants({variant:'outline'})}>Return home</Link></div></main>;
}
