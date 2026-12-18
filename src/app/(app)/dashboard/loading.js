import { Logo } from '@/components/layout/logo';
export default function Loading(){
  return <main aria-busy="true" className="min-h-svh md:grid md:grid-cols-[245px_minmax(0,1fr)]">
    <aside className="border-b bg-sidebar p-5 md:border-r md:border-b-0"><Logo/><div className="mt-8 hidden space-y-4 md:block">{[1,2,3,4].map(i=><div key={i} className="h-9 rounded-md bg-muted animate-pulse motion-reduce:animate-none"/>)}</div></aside>
    <section className="space-y-6 p-6 md:p-10"><p role="status" className="text-sm text-muted-foreground">Loading workspace…</p><div className="h-10 w-48 animate-pulse rounded-lg bg-muted motion-reduce:animate-none"/><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1,2,3,4,5,6].map(i=><div key={i} className="h-44 animate-pulse rounded-xl border bg-muted motion-reduce:animate-none"/>)}</div></section>
  </main>;
}
