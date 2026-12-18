'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { Command as CommandMenu } from 'cmdk';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ChevronDown, Command, Link2, PanelRightClose, PanelRightOpen, RefreshCw, LoaderCircle, Check, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogTitle, DialogHeader, DialogDescription } from '@/components/ui/dialog';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@/components/ui/resizable';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Logo } from '@/components/layout/logo';
import { LoadingState } from '@/components/ui/loading-state';
import { autoLayout } from '@/lib/canvas/autoLayout';
import { CanvasSurface } from '@/components/canvas/canvas-surface';
import { persistedCanvas, reconcileRelations } from '@/lib/canvas/model';
import { useAutosave } from '@/hooks/use-autosave';
import { api } from '@/lib/api-client';
import { ExportMenu } from './export-dialog';
import AgentPanel from './agent-panel';

const DocumentPane=dynamic(()=>import('./document-pane'),{ssr:false,loading:()=> <LoadingState label="Loading document…"/>});
function subscribe(fn){const m=window.matchMedia('(max-width: 900px)');m.addEventListener('change',fn);return()=>m.removeEventListener('change',fn);}
function isNarrow(){return window.matchMedia('(max-width: 900px)').matches;}
function ShareControl({fileId,share,setShare,flush}) {
  const [busy,setBusy]=useState(false);
  const url=share.enabled&&share.shareId?new URL('/s/'+share.shareId,typeof window==='undefined'?process.env.NEXT_PUBLIC_APP_URL||'http://localhost:3000':window.location.origin).href:'';
  async function toggle(enabled,regenerate=false) {
    setBusy(true);try{if(enabled&&!await flush())throw new Error('Save your changes before sharing.');const next=await api('/api/files/'+fileId+'/share',{method:'POST',data:{enabled,regenerate}});setShare(next);toast.success(enabled?'Public link enabled.':'Public link disabled.');}catch(err){toast.error(err.message);}finally{setBusy(false);}
  }
  return <Popover><PopoverTrigger render={<Button variant="outline" size="sm"/>}><Link2/> Share</PopoverTrigger><PopoverContent align="end" className="w-80"><h3 className="font-semibold">Share design</h3><label className="flex items-center justify-between gap-3 text-sm">Anyone with the link can view<Switch checked={share.enabled} disabled={busy} onCheckedChange={enabled=>toggle(enabled)}/></label>{url?<><Input readOnly value={url} aria-label="Public share link"/><div className="flex gap-2"><Button className="flex-1" disabled={busy} onClick={async()=>{try{await navigator.clipboard.writeText(url);toast.success('Link copied.');}catch{toast.error('Copy the link from the field above.');}}}>Copy link</Button><Button variant="outline" disabled={busy} onClick={()=>toggle(true,true)}><RefreshCw/> Regenerate</Button></div></>:<p className="text-xs text-muted-foreground">Link is off. Your file is private.</p>}</PopoverContent></Popover>;
}
export default function Workspace({initialFile,readOnly=false}) {
  const router=useRouter();
  const [title,setTitle]=useState(initialFile.title),[titleDraft,setTitleDraft]=useState(initialFile.title),[blocks,setBlocks]=useState(initialFile.document||[]),[canvas,setCanvas]=useState(()=>reconcileRelations(initialFile.canvas)),[mode,setMode]=useState(initialFile.layoutMode||'both'),[share,setShare]=useState(initialFile.share||{enabled:false});
  const [chat,setChat]=useState(false),[commands,setCommands]=useState(false),[pdfOpen,setPdfOpen]=useState(false);
  const [agentBusy,setAgentBusy]=useState(false),[expanded,setExpanded]=useState(false),[docRevision,setDocRevision]=useState(0);
  const busyRef=useRef(false),agentCheckpoint=useRef(false);
  const narrow=useSyncExternalStore(subscribe,isNarrow,()=>false);
  const editorRef=useRef(null),canvasRef=useRef(null);
  const {status,schedule,flush}=useAutosave(initialFile.id,!readOnly);
  const stored=useRef(JSON.stringify(persistedCanvas(initialFile.canvas)));
  const updateCanvas=useCallback(next=>{if(busyRef.current)return;setCanvas(next);const clean=persistedCanvas(next),json=JSON.stringify(clean);if(json!==stored.current){stored.current=json;schedule({canvas:clean});}},[schedule]);
  function updateDocument(next){if(busyRef.current)return;setBlocks(next);schedule({document:next});}
  function changeMode(next){if(busyRef.current)return;setMode(next);schedule({layoutMode:next});}
  function finishTitle(){if(busyRef.current)return;const value=titleDraft.trim()||title;setTitleDraft(value);if(value!==title){setTitle(value);schedule({title:value});}}
  async function back(){if(busyRef.current)return;if(await flush())router.push('/dashboard');else toast.error('Changes could not be saved. Please retry.');}
  useEffect(()=>{function keyboard(e){if(busyRef.current||!(e.metaKey||e.ctrlKey))return;if(e.key.toLowerCase()==='k'){e.preventDefault();setCommands(v=>!v);}else if(e.key.toLowerCase()==='j'&&!readOnly){e.preventDefault();setChat(true);}}window.addEventListener('keydown',keyboard);return()=>window.removeEventListener('keydown',keyboard);},[readOnly]);
  const file={...initialFile,title,document:blocks,canvas:persistedCanvas(canvas),layoutMode:mode};
  const actions=[...(!readOnly?['New file','Toggle agent','Search icons','Auto layout']:[]),'Show Document','Show Both','Show Canvas','Fit diagram','Export PDF'];
  async function runCommand(label){
    if(busyRef.current)return;
    if(label==='New file'){if(!await flush())return toast.error('Save failed');try{const f=await api('/api/files',{method:'POST',data:{}});router.push('/w/'+f.id);}catch(e){toast.error(e.message);}}
    else if(label==='Toggle agent'){if(chat)closeChat();else setChat(true);}
    else if(label==='Search icons'){if(mode==='document'){changeMode('both');setTimeout(()=>canvasRef.current?.icons(),300);}else canvasRef.current?.icons();}
    else if(label==='Auto layout'){if(canvasRef.current)canvasRef.current.layout();else if(canvas.nodes.length){updateCanvas(autoLayout(canvas));changeMode('canvas');toast.success('Canvas arranged.');}else toast.info('Add a node before arranging the canvas.');}
    else if(label==='Fit diagram')canvasRef.current?.fit();
    else if(label==='Export PDF')setPdfOpen(true);
    else if(label.startsWith('Show '))changeMode(label.slice(5).toLowerCase());
  }
  const showDoc=!expanded&&mode!=='canvas',showCanvas=!expanded&&mode!=='document';
  function setBusy(value){busyRef.current=value;setAgentBusy(value);if(value)agentCheckpoint.current=false;}
  function receiveWorkspace(data){
    if(data.canvas){
      if(!agentCheckpoint.current){canvasRef.current?.checkpoint();agentCheckpoint.current=true;}
      stored.current=JSON.stringify(persistedCanvas(data.canvas));setCanvas(data.canvas);
      if(data.fit)requestAnimationFrame(()=>requestAnimationFrame(()=>canvasRef.current?.fit()));
    }
    if(data.document){setBlocks(data.document);setDocRevision(v=>v+1);}
  }
  async function settled(){
    try{const latest=await api('/api/files/'+initialFile.id);if(JSON.stringify(persistedCanvas(latest.canvas))!==stored.current)receiveWorkspace({canvas:latest.canvas});setBlocks(previous=>{if(JSON.stringify(previous)===JSON.stringify(latest.document))return previous;return latest.document;});setDocRevision(v=>v+1);}
    catch(e){toast.error('Could not refresh the saved file: '+e.message);}
  }
  function closeChat(){if(!busyRef.current){setExpanded(false);setChat(false);}}
  return <div className="flex h-dvh min-h-0 flex-col bg-background">
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2">{readOnly?<Logo/>:<><Button variant="ghost" size="icon-sm" onClick={back} disabled={agentBusy} aria-label="Back to dashboard"><ArrowLeft/></Button><Logo compact/></>}
        {readOnly?<h1 className="truncate text-sm font-medium">{title}</h1>:<><Input aria-label="File title" disabled={agentBusy} className="h-8 w-44 min-w-20 border-transparent font-medium hover:border-border" value={titleDraft} maxLength={160} onChange={e=>setTitleDraft(e.target.value)} onBlur={finishTitle} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/><button className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex" onClick={()=>void flush()} title={status==='Save failed'?'Retry save':status} aria-live="polite">{status==='Saving…'?<LoaderCircle className="size-3 animate-spin motion-reduce:animate-none"/>:status==='Saved'?<Check className="size-3 text-chart-3 dark:text-chart-1"/>:status==='Save failed'?<AlertCircle className="size-3 text-destructive"/>:null}{status}</button></>}</div>
      <div className="flex gap-0.5 rounded-lg border bg-muted/30 p-0.5" aria-label="Workspace layout">{[['Document','document'],['Both','both'],['Canvas','canvas']].map(([label,value])=><Button key={value} size="sm" variant={mode===value?'secondary':'ghost'} aria-pressed={mode===value} disabled={agentBusy} onClick={()=>changeMode(value)}>{label}</Button>)}</div>
      <div className="flex flex-1 flex-wrap items-center justify-end gap-2"><Button variant="outline" size="sm" aria-label="Command palette" disabled={agentBusy} onClick={()=>setCommands(true)}><Command className="size-3.5"/> K</Button>{!readOnly&&!agentBusy&&<ShareControl fileId={initialFile.id} share={share} setShare={setShare} flush={flush}/>}<ExportMenu file={file} editorRef={editorRef} open={pdfOpen} setOpen={setPdfOpen} shared={readOnly}/><ThemeToggle/>{!readOnly&&<Button variant="ghost" size="icon-sm" aria-label={chat?'Close agent panel':'Open agent panel'} disabled={agentBusy} onClick={()=>chat?closeChat():setChat(true)}>{chat?<PanelRightClose/>:<PanelRightOpen/>}</Button>}</div>
    </header>
    <main className="relative min-h-0 min-w-0 flex-1">
      <ResizablePanelGroup className="absolute inset-0 min-h-0 min-w-0" orientation={narrow?'vertical':'horizontal'}>
        {showDoc&&<ResizablePanel key="document" id="document" defaultSize={chat?(showCanvas?(narrow?'30%':'30%'):(narrow?'70%':'72%')):(showCanvas?'42%':'100%')} minSize={narrow?'15%':'20%'}><DocumentPane key={docRevision} blocks={blocks} title={title} onChange={updateDocument} editorRef={editorRef} readOnly={readOnly||agentBusy} onGenerate={()=>setChat(true)}/></ResizablePanel>}
        {showDoc&&showCanvas&&<ResizableHandle key="doc-canvas" withHandle aria-label="Resize document and canvas"/>}
        {showCanvas&&<ResizablePanel key="canvas" id="canvas" defaultSize={chat?(showDoc?(narrow?'40%':'42%'):(narrow?'70%':'72%')):(showDoc?'58%':'100%')} minSize={narrow?'15%':'25%'}><CanvasSurface canvas={canvas} onChange={updateCanvas} readOnly={readOnly||agentBusy} controllerRef={canvasRef}/></ResizablePanel>}
        {chat&&!readOnly&&<>{!expanded&&<ResizableHandle key="agent-handle" withHandle aria-label="Resize agent panel"/>}<ResizablePanel key="agent" id="agent" defaultSize={expanded?'100%':narrow?'30%':'28%'} minSize={narrow?'15%':'24%'} maxSize={expanded?'100%':narrow?'65%':'55%'}><AgentPanel fileId={initialFile.id} onClose={closeChat} expanded={expanded} onExpand={()=>setExpanded(v=>!v)} busy={agentBusy} onBusy={setBusy} beforeSend={flush} onWorkspace={receiveWorkspace} onSettled={settled}/></ResizablePanel></>}
      </ResizablePanelGroup>
    </main>
    {readOnly&&<footer className="flex h-9 shrink-0 items-center justify-center border-t text-xs text-muted-foreground"><Link href="/" className="hover:text-foreground">Made with Sketcher · Read only</Link></footer>}
    <Dialog open={commands} onOpenChange={setCommands}><DialogContent><DialogHeader><DialogTitle>Commands</DialogTitle><DialogDescription>Navigate and edit your workspace.</DialogDescription></DialogHeader><CommandMenu label="Workspace commands"><CommandMenu.Input placeholder="Search commands…" autoFocus className="mb-2 h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-1 focus:ring-ring"/><CommandMenu.List className="max-h-80 overflow-auto"><CommandMenu.Empty className="p-3 text-sm text-muted-foreground">No commands found.</CommandMenu.Empty>{actions.map(label=><CommandMenu.Item key={label} value={label} className="flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-2 text-left text-sm data-[selected=true]:bg-muted" onSelect={()=>{setCommands(false);void runCommand(label);}}>{label}<ChevronDown className="size-3 -rotate-90 text-muted-foreground"/></CommandMenu.Item>)}</CommandMenu.List></CommandMenu></DialogContent></Dialog>
  </div>;
}
