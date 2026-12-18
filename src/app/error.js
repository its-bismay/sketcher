'use client';
import Link from 'next/link';
import { Logo } from '@/components/layout/logo';
import { Button,buttonVariants } from '@/components/ui/button';

export default function Error({reset}){
  return <main className="grid min-h-svh place-items-center p-6"><div className="flex max-w-sm flex-col items-center gap-5 text-center" role="alert"><Logo/><h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1><p className="text-sm text-muted-foreground">Sketcher could not load this view. Try again or return to your workspace.</p><div className="flex flex-wrap justify-center gap-2"><Button onClick={reset}>Try again</Button><Link href="/dashboard" className={buttonVariants({variant:'outline'})}>Dashboard</Link></div></div></main>;
}
