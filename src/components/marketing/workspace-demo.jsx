'use client';
import { ArrowUp, Bot, Check, FileText, List, Sparkles, Code, Link2, Plus, Share2, Workflow, PanelRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { WindowFrame } from './window-frame';
import { DemoCanvas } from './demo-canvas';
import { ToolCallChip } from '@/components/workspace/tool-call-chip';
import { scenarios } from '@/content/demo-scenarios';
import { useDemoTimeline } from '@/hooks/use-demo-timeline';

function DemoDocument({ scenario, elapsed }) {
  const streamed = (text, at, speed = 24) => text.slice(0, Math.max(0, Math.floor((elapsed - at) / speed)));
  return <div className="flex h-full min-h-0 min-w-0 flex-col bg-card">
    <div className="flex h-10 shrink-0 items-center gap-2 border-b px-4 text-xs text-muted-foreground"><FileText size={14}/> Design document</div>
    <div className="flex-1 min-h-0 min-w-0 overflow-y-auto p-5 sm:p-6 [overflow-wrap:anywhere]">
      <h4 className="text-lg font-semibold leading-tight tracking-tight">{elapsed < 6000 ? 'Untitled document' : streamed(scenario.title, 6000, 35)}</h4>
      {elapsed < 6000 ? <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Start with a prompt to write your design.</p> : <div className="mt-3 space-y-4 text-xs leading-relaxed text-muted-foreground">
        <p>{streamed(scenario.description,6650,10)}</p>
        {scenario.sections.map(([title, text], i) => elapsed >= 7600 + i * 1450 && <section key={title}><h5 className="mb-1 text-sm font-semibold text-foreground">{title}</h5><p>{streamed(text,7700+i*1450,12)}</p></section>)}
      </div>}
    </div>
    <div className="flex h-10 shrink-0 items-center gap-3 border-t px-4 text-muted-foreground" aria-hidden="true"><Plus size={14}/><span className="text-xs font-semibold">Aa</span><List size={14}/><Code size={14}/><Link2 size={14}/></div>
  </div>;
}

function DemoChat({ scenario, elapsed, mode }) {
  const messagesRef = useRef(null);
  const typed = scenario.prompt.slice(0, Math.max(0, Math.floor((elapsed - 500) / 20)));
  const submitted = elapsed >= 3400;
  const finished = elapsed >= 13000;
  const visibleTools = scenario.tools.filter((_, i) => elapsed >= 3900 + i * 850);
  const toolCount = visibleTools.length;
  useEffect(() => {
    const panel = messagesRef.current;
    if (panel) panel.scrollTop = submitted ? panel.scrollHeight : 0;
  }, [toolCount, finished, submitted]);
  return <div className="demo-chat flex min-h-0 flex-col bg-card">
    <div className="flex h-10 shrink-0 items-center gap-2 border-b px-4 text-xs font-semibold"><Bot size={15} className="text-chart-3 dark:text-chart-1"/> Sketcher agent<Sparkles className="ml-auto size-3.5 text-muted-foreground"/></div>
    <div ref={messagesRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 [scrollbar-width:thin]">
      {submitted && <div className="ml-2 rounded-lg bg-muted px-3 py-2.5 text-xs leading-relaxed [overflow-wrap:anywhere]">{scenario.prompt}</div>}
      {submitted && <div className="flex items-center gap-2 text-xs font-medium"><Sparkles className="size-3.5 shrink-0 text-chart-3 dark:text-chart-1"/>{finished ? 'Design is ready' : 'Generating your design…'}</div>}
      <div className="space-y-1.5">{visibleTools.slice(-3).map(label => <ToolCallChip key={label} label={label} done={elapsed > 4600 + scenario.tools.indexOf(label) * 850}/>)}</div>
      {finished && <p className="flex gap-1.5 text-xs leading-relaxed text-muted-foreground"><Check className="size-3.5 shrink-0 text-chart-3 dark:text-chart-1"/>{mode === 'document' ? 'Design document created.' : mode === 'canvas' ? 'Diagram created.' : 'Design completed.'}</p>}
    </div>
    <div className="shrink-0 border-t p-3">
      <div className="mb-2 flex justify-between text-[10px] text-muted-foreground"><span>Agent progress</span><span>{finished ? 'Complete' : submitted ? 'Working' : 'Ready'}</span></div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-chart-2 transition-[width] duration-300" style={{width:`${Math.max(0,Math.min(100,(elapsed-3400)/95))}%`}}/></div>
      <div className="rounded-lg border bg-background p-2.5 text-xs leading-relaxed"><span className={submitted || !typed ? 'text-muted-foreground' : ''}>{submitted || !typed ? 'Ask for a diagram or document…' : typed}{!submitted && typed && <span className="ml-0.5 inline-block h-3 w-px bg-foreground"/>}</span><div className="mt-2 flex items-center justify-between text-muted-foreground"><Plus size={15}/><span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground"><ArrowUp size={14}/></span></div></div>
    </div>
  </div>;
}

function DemoMode({ mode }) {
  return <div className={`flex shrink-0 items-center gap-1 rounded-md bg-muted px-2.5 py-1 text-[11px] font-medium ${mode === 'hero' ? 'demo-mode-hero' : ''}`}>
    {mode === 'document' ? <span>Document</span> : <span className="demo-mode-canvas">Canvas</span>}
    {mode === 'hero' && <span className="demo-mode-both">Both</span>}
  </div>;
}

export function WorkspaceDemo({ compact = false, fixedScenario, documentOnly = false }) {
  const dataset = fixedScenario === undefined ? scenarios : [scenarios[fixedScenario]];
  const ref = useRef(null);
  const timeline = useDemoTimeline(dataset.length, ref);
  const scenario = dataset[timeline.index];
  const mode = documentOnly ? 'document' : compact ? 'canvas' : 'hero';
  return <div ref={ref} className="workspace-demo min-w-0 w-full">
    <WindowFrame title={compact ? scenario.title : 'Sketcher / Workspace preview'} playing={timeline.playing} reducedMotion={timeline.reducedMotion} onToggle={timeline.toggle} onReplay={timeline.replay}>
      <AnimatePresence mode="wait"><motion.div key={timeline.sceneKey} initial={{opacity:timeline.reducedMotion?1:0}} animate={{opacity:1}} exit={{opacity:timeline.reducedMotion?1:0}} transition={{duration:timeline.reducedMotion?0:0.2}}>
        <div className="flex min-w-0 h-11 items-center gap-3 border-b bg-card px-3 sm:px-4 text-xs" aria-hidden="true">
          <Workflow size={15} className="shrink-0 text-chart-3 dark:text-chart-1"/>
          <span className="min-w-0 flex-1 truncate font-medium">{scenario.title}</span>
          <DemoMode mode={mode}/>
          <div className="demo-top-actions shrink-0 items-center gap-3 text-muted-foreground"><Share2 size={14}/><PanelRight size={14}/></div>
        </div>
        <div className={`demo-grid ${mode === 'hero' ? 'demo-grid-hero' : ''} ${documentOnly ? 'demo-document-only' : ''}`}>
          {mode === 'hero' && <div className="demo-extra-document"><DemoDocument scenario={scenario} elapsed={timeline.elapsed}/></div>}
          <div className="demo-main overflow-hidden">
            {documentOnly ? <DemoDocument scenario={scenario} elapsed={timeline.elapsed}/> : <DemoCanvas scenario={scenario} elapsed={timeline.elapsed} compact={compact}/>}
          </div>
          <DemoChat scenario={scenario} elapsed={timeline.elapsed} mode={mode}/>
        </div>
      </motion.div></AnimatePresence>
    </WindowFrame>
    {!compact && <div className="mt-4 flex flex-wrap items-center justify-center gap-2" aria-label="Choose an example">{scenarios.map((item,index) => <button type="button" key={item.title} onClick={()=>timeline.select(index)} aria-pressed={index===timeline.index} className={`rounded-full border px-3.5 py-2 text-xs transition-colors ${index===timeline.index?'border-primary bg-primary text-primary-foreground':'border-border bg-background text-muted-foreground hover:text-foreground'}`}>{item.title}</button>)}</div>}
  </div>;
}
