import { Pause, Play, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
export function WindowFrame({ children, title, playing, reducedMotion, onToggle, onReplay, className }) {
  return <div className={cn('overflow-hidden rounded-2xl border border-border bg-card shadow-sm', className)}>
    <div className="flex h-11 items-center gap-3 border-b bg-muted/30 px-3 sm:px-4">
      <div className="flex gap-1.5" aria-hidden="true">{[0,1,2].map(i=><span key={i} className="size-2 rounded-full bg-muted-foreground/30"/>)}</div>
      <span className="min-w-0 truncate text-xs font-medium text-muted-foreground">{title}</span>
      <div className="ml-auto flex items-center gap-1">
        {reducedMotion?<span className="text-xs text-muted-foreground">Static preview</span>:<>
        <Button variant="ghost" size="icon" title="Replay demo" aria-label="Replay demo" onClick={onReplay}><RotateCcw/></Button>
        <Button variant="ghost" size="icon" title={playing?'Pause demo':'Play demo'} aria-label={playing?'Pause demo':'Play demo'} onClick={onToggle}>{playing?<Pause/>:<Play/>}</Button>
      </>}
      </div>
    </div>{children}
  </div>;
}
