import Image from 'next/image';
import Link from 'next/link';

export function Logo({ compact = false, href = '/' }) {
  return <Link href={href} aria-label="Sketcher home" className="inline-flex shrink-0 items-center gap-1.5">
    <Image src="/sketcher-logo.png" alt="" width={44} height={42} className={compact?'size-8 object-contain':'size-10 object-contain'} priority/>
    <span className={'font-bold tracking-tight text-chart-3 dark:text-chart-1 '+(compact?'hidden text-lg sm:inline':'text-2xl')}>Sketcher</span>
  </Link>;
}
