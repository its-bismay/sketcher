import { cn } from '@/lib/utils';
export function SectionContainer({ children, className, ...props }) {
  return <div className={cn('mx-auto w-full max-w-[1360px] px-5 sm:px-8 lg:px-12', className)} {...props}>{children}</div>;
}
