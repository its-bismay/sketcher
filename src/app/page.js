import Link from 'next/link';
import { ArrowRight, Box, Database, FileText, Sparkles, Workflow, GitBranch, Share2 } from 'lucide-react';
import { Logo } from '@/components/layout/logo';
import { SectionContainer } from '@/components/layout/section-container';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Chip } from '@/components/marketing/chip';
import { WorkspaceDemo } from '@/components/marketing/workspace-demo';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getSession } from '@/lib/auth/session';

function StartLink({children='Get started',className,signedIn=false}) {
  return <Link href={signedIn?'/dashboard':'/signup'} className={cn(buttonVariants({size:'lg'}),'h-11 px-5 text-sm',className)}>{signedIn?'Dashboard':children}<ArrowRight className="size-4"/></Link>;
}
function Navbar({signedIn}) {
  return <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-lg">
    <SectionContainer className="flex h-[68px] items-center justify-between gap-2 max-[420px]:px-3 sm:gap-4">
      <div className="flex items-center gap-10"><Logo/><nav aria-label="Main navigation" className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex"><Link href="#product" className="hover:text-foreground">Product</Link><Link href="#examples" className="hover:text-foreground">Examples</Link><Link href="#workflow" className="hover:text-foreground">How it works</Link></nav></div>
      <div className="flex items-center gap-2 sm:gap-4"><ThemeToggle/>{!signedIn&&<Link href="/login" className="hidden text-sm font-medium hover:underline sm:block">Log in</Link>}<StartLink signedIn={signedIn} className="h-9 px-2.5 sm:px-4 max-[420px]:[&_svg]:hidden"/></div>
    </SectionContainer>
  </header>;
}
function FeatureCard({title,description,children}) {
  return <article className="flex min-w-0 flex-col gap-6 rounded-2xl border bg-card p-4 sm:p-6 lg:p-8"><div><h3 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h3><p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">{description}</p></div>{children}</article>;
}
export default async function Home() {
  const signedIn=Boolean(await getSession());
  return <>
    <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:p-3">Skip to content</a>
    <Navbar signedIn={signedIn}/>
    <main id="main" className="flex-1" tabIndex={-1}>
      <section id="product" className="scroll-mt-20 pt-20 sm:pt-24 lg:pt-[max(70px,calc(22.5svh_-_130px))]">
        <SectionContainer>
          <div className="mx-auto max-w-6xl text-center">
            <h1 className="text-balance text-[clamp(2rem,4.1vw,3.5rem)] lg:text-[clamp(2rem,4.7vw,4rem)] font-semibold leading-[1.1] tracking-[-0.05em]"><span className="mb-1.5 block text-[0.86em] text-muted-foreground">AI-native</span><span className="block">software design, drawn for you.</span></h1>
            <div className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center justify-center gap-x-2 gap-y-2 text-sm text-muted-foreground sm:text-base"><Chip icon={Box}>Architecture diagrams</Chip><Chip icon={Database}>Database schemas</Chip><Chip icon={FileText}>Design docs</Chip><span>from a single prompt.</span></div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3"><StartLink signedIn={signedIn}>Get started free</StartLink><Link href="#demo" className={cn(buttonVariants({variant:'outline',size:'lg'}),'h-11 px-5 text-sm')}>See it in action</Link></div>
          </div>
          <div id="demo" className="mt-7 scroll-mt-24 sm:mt-9 lg:mt-[max(78px,calc(22.5svh_-_122px))]"><WorkspaceDemo/></div>
        </SectionContainer>
      </section>
      <section id="examples" className="scroll-mt-24 py-20 sm:py-28">
        <SectionContainer>
          <div className="mx-auto mb-10 max-w-2xl text-center"><h2 className="text-3xl font-semibold leading-tight tracking-tighter sm:text-5xl">From an idea to a working design.</h2><p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">Watch the agent turn plain language into connected systems and clear technical explanations.</p></div>
          <div className="grid grid-cols-1 gap-8">
            <FeatureCard title="Design systems, not boxes." description="Describe services, databases and event flows. Sketcher builds a connected architecture you can refine."><WorkspaceDemo compact fixedScenario={1}/></FeatureCard>
            <FeatureCard title="Every design has a story." description="Let the agent explain data models, constraints and decisions right alongside your diagram."><WorkspaceDemo compact fixedScenario={2} documentOnly/></FeatureCard>
          </div>
        </SectionContainer>
      </section>
      <section id="workflow" className="scroll-mt-24 border-y bg-muted/30 py-16 sm:py-20">
        <SectionContainer><div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:items-start"><div><h2 className="text-3xl font-semibold tracking-tighter sm:text-4xl">One place to think, draw and explain.</h2><p className="mt-4 max-w-sm leading-relaxed text-muted-foreground">The workflow stays simple, whether you start with a blank canvas or an idea written in natural language.</p></div><div className="grid gap-7 sm:grid-cols-3">{[{Icon:Sparkles,title:'Describe',text:'Tell the agent what you want to build.'},{Icon:GitBranch,title:'Refine',text:'Connect services, edit tables and improve the design.'},{Icon:Share2,title:'Share',text:'Export your work or share a read-only link.'}].map(({Icon,title,text})=><article key={title} className="border-l pl-4"><Icon className="mb-4 size-6 text-chart-3 dark:text-chart-1"/><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p></article>)}</div></div></SectionContainer>
      </section>
      <section className="py-20 text-center sm:py-28"><SectionContainer><Workflow className="mx-auto mb-5 size-9 text-chart-3 dark:text-chart-1"/><h2 className="text-3xl font-semibold tracking-tighter sm:text-5xl">Your next idea starts with a prompt.</h2><div className="mt-7"><StartLink signedIn={signedIn}>Start with Sketcher</StartLink></div></SectionContainer></section>
    </main>
    <footer className="border-t"><SectionContainer className="flex flex-wrap items-center justify-between gap-5 py-8"><Logo/><nav aria-label="Footer navigation" className="flex flex-wrap gap-5 text-sm text-muted-foreground"><Link href="#product" className="hover:text-foreground">Product</Link><Link href="#examples" className="hover:text-foreground">Examples</Link><Link href="#workflow" className="hover:text-foreground">How it works</Link></nav><span className="text-xs text-muted-foreground">© 2026 Sketcher</span></SectionContainer></footer>
  </>;
}
