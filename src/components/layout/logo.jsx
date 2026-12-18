import Image from 'next/image';
import Link from 'next/link';

const logo = '/Sketcher%20AI%20Canvas%20Logo.png';

export function Logo({ compact = false, href = '/' }) {
  return <Link href={href} aria-label="Sketcher home" className="inline-flex shrink-0 items-center">
    {compact ? <span className="relative block size-9 overflow-hidden" aria-hidden="true">
      <Image src={logo} alt="" width={135} height={45} className="absolute -left-2 -top-1.5 max-w-none" />
    </span> : <span className="relative block w-[152px] max-[420px]:w-[126px] sm:w-[165px]">
      <Image src={logo} alt="Sketcher" width={2172} height={724} className="block h-auto w-full" priority />
      {/* Keep the mascot unchanged; only lighten the existing artwork's wordmark in dark mode. */}
      <Image src={logo} alt="" aria-hidden="true" width={2172} height={724} className="pointer-events-none absolute inset-0 hidden h-auto w-full brightness-0 invert [clip-path:inset(0_0_0_31%)] dark:block" />
    </span>}
  </Link>;
}
