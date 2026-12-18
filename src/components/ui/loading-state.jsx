import { LoaderCircle } from 'lucide-react';

export function LoadingState({label='Loading…',className=''}) {
  return <div role="status" className={'flex h-full min-h-0 flex-1 items-center justify-center gap-2 text-sm text-muted-foreground '+className}>
    <LoaderCircle aria-hidden="true" className="size-5 shrink-0 animate-spin text-chart-3 motion-reduce:animate-none dark:text-chart-1"/>
    <span>{label}</span>
  </div>;
}
