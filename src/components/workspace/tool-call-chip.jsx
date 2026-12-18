import { Check, LoaderCircle, Terminal } from 'lucide-react';
export function ToolCallChip({ label, done }) {
  return <div className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-2 text-[10px] font-mono"><Terminal className="size-3 shrink-0 text-muted-foreground"/><span className="min-w-0 truncate">{label}</span>{done?<Check className="ml-auto size-3 shrink-0 text-chart-3 dark:text-chart-1"/>:<LoaderCircle className="ml-auto size-3 shrink-0 motion-safe:animate-spin text-muted-foreground"/>}</div>;
}
