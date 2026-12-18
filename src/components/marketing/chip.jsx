export function Chip({ icon: Icon, children }) {
  return <span className="inline-flex items-center gap-1.5 rounded-md bg-chart-1/15 px-2 py-1 font-medium text-foreground whitespace-nowrap"><Icon className="size-4 text-chart-3 dark:text-chart-1" aria-hidden="true"/>{children}</span>;
}
