'use client';
import { useCallback,useEffect,useRef,useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport,isToolUIPart,getToolName } from 'ai';
import Markdown from 'react-markdown';
import { ArrowUp,Bot,Check,ChevronRight,Clock,FilePlus,Loader2,Maximize2,Minimize2,Plus,Square,Trash2,X,AlertCircle,FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Popover,PopoverContent,PopoverTrigger } from '@/components/ui/popover';
import { api } from '@/lib/api-client';
import { toast } from 'sonner';
import { LoadingState } from '@/components/ui/loading-state';

const examples=['Design a database schema for an e-commerce app.','Draw a scalable event processing pipeline.','Write a technical design document for this system.','Add an authentication service to the architecture.'];
function IconButton({icon:Icon,label,...props}){return <Button variant="ghost" size="icon-sm" title={label} aria-label={label} {...props}><Icon/></Button>;}
function ToolCard({part}) {
  const error=part.state==='output-error'||part.state==='output-denied'||part.output?.ok===false;
  const done=part.state==='output-available'&&!error;
  return <details className="group min-w-0 rounded-md border bg-card text-xs"><summary className="flex cursor-pointer list-none items-center gap-2 px-2.5 py-2"><ChevronRight className="size-3 shrink-0 text-muted-foreground group-open:rotate-90"/><code className="min-w-0 flex-1 truncate">{getToolName(part)}</code>{error?<AlertCircle className="size-4 shrink-0 text-destructive"/>:done?<Check className="size-4 shrink-0 text-chart-3 dark:text-chart-1"/>:<Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none text-muted-foreground"/>}</summary><div className="space-y-2 border-t px-3 py-2"><p className="text-muted-foreground">{error?'Error':done?'Completed':'Running'}</p>{part.input&&<pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all text-[11px]">{JSON.stringify(part.input,null,2)}</pre>}{error&&<p className="break-words text-destructive">{part.output?.error||part.errorText||'Tool failed.'}</p>}</div></details>;
}
function Session({chat,usage,setUsage,onBusy,beforeSend,onWorkspace,onSettled}) {
  const [input,setInput]=useState(''),[attachments,setAttachments]=useState([]),[starting,setStarting]=useState(false);
  const upload=useRef(null),scroll=useRef(null),sending=useRef(false);
  const {messages,status,error,sendMessage,stop,clearError}=useChat({
    id:chat.id,messages:chat.messages,
    transport:new DefaultChatTransport({api:'/api/chat',prepareSendMessagesRequest:({id,messages})=>({body:{id,message:messages.at(-1)}})}),
    onError:()=>toast.error('Generation failed. See the agent panel for details.'),
    onData:part=>{if(part.type==='data-workspace')onWorkspace(part.data);if(part.type==='data-usage')setUsage(part.data);},
    onFinish:async({isAbort,isError,isDisconnect}={})=>{try{await onSettled();if(isAbort)toast.info('Generation stopped. Completed changes were kept.');else if(!isError&&!isDisconnect)toast.success('Sketcher finished.');}finally{sending.current=false;setStarting(false);onBusy(false);}},
  });
  const busy=starting||status==='submitted'||status==='streaming';
  useEffect(()=>{scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:'instant'});},[messages,status]);
  async function send(value=input){
    if(sending.current||busy||(!value.trim()&&!attachments.length))return;
    sending.current=true;setStarting(true);onBusy(true);
    try{
      if(!await beforeSend())throw new Error('Save failed. Retry before sending.');
      const prompt=[value.trim(),...attachments.map(f=>'\nAttached file: '+f.name+'\n'+f.text)].join('\n').trim();
      if(prompt.length>48000)throw new Error('Prompt and attachments must be under 48,000 characters.');
      setInput('');setAttachments([]);clearError();await sendMessage({text:prompt});
    }catch(e){toast.error(e.message);sending.current=false;setStarting(false);onBusy(false);}
  }
  async function attach(e){
    const files=Array.from(e.target.files||[]);e.target.value='';
    try{
      const next=await Promise.all(files.map(async f=>{if(f.size>24000)throw new Error('Attach text files smaller than 24 KB.');return {name:f.name,text:await f.text()};}));
      setAttachments(old=>[...old,...next].slice(0,3));
    }catch(err){toast.error(err.message);}
  }
  const used=usage?.aiCreditsUsed??0,limit=usage?.aiCreditsLimit??0,empty=messages.length===0;
  return <>
    <div ref={scroll} className="min-h-0 flex-1 overflow-auto overscroll-contain px-3 py-4 sm:px-4">
      {empty?<div className="flex min-h-full flex-col justify-center gap-3 py-4"><Bot className="size-8 text-chart-3 dark:text-chart-1"/><h2 className="font-semibold">Design with Sketcher</h2><p className="text-sm text-muted-foreground">Describe what you want to build or change.</p><div className="space-y-2">{examples.map(p=><button key={p} disabled={busy} onClick={()=>setInput(p)} className="w-full rounded-lg border bg-card px-3 py-2.5 text-left text-xs leading-relaxed hover:bg-muted">{p}</button>)}</div></div>:<div className="space-y-5">{messages.map(m=><div key={m.id} className={m.role==='user'?'ml-4 rounded-xl bg-muted px-3 py-2.5':'min-w-0 space-y-2'}>{m.role==='assistant'&&<div className="flex items-center gap-2 text-xs font-medium"><Bot className="size-4 text-chart-3 dark:text-chart-1"/> Sketcher</div>}{m.parts.map((p,i)=>p.type==='text'?<div key={i} className="sketcher-chat-markdown break-words text-sm leading-relaxed"><Markdown skipHtml disallowedElements={['img']}>{p.text}</Markdown></div>:isToolUIPart(p)?<ToolCard key={p.toolCallId} part={p}/>:null)}</div>)}</div>}
      {busy&&<div role="status" className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin text-chart-3 motion-reduce:animate-none dark:text-chart-1"/>{starting&&status==='ready'?'Saving your workspace…':'Sketcher is working…'}</div>}
      {error&&<div role="alert" className="mt-3 rounded-lg border border-destructive/40 p-3 text-xs text-destructive">{error.message.startsWith('{')?(()=>{try{return JSON.parse(error.message).error||'Request failed.';}catch{return 'Request failed.';}})():error.message}</div>}
    </div>
    <div className="shrink-0 space-y-3 border-t bg-background p-3">
      <div className="space-y-1.5"><div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-chart-1 transition-[width]" style={{width:(limit?Math.min(100,used/limit*100):0)+'%'}}/></div><div className="flex justify-between text-xs text-muted-foreground"><span>{usage?used+' of '+limit+' AI credits':'Loading credits…'}</span><span>Monthly</span></div></div>
      <form className="rounded-xl border bg-card p-2 focus-within:border-ring" onSubmit={e=>{e.preventDefault();void send();}}>
        {attachments.length>0&&<div className="flex flex-wrap gap-1 px-1 pb-2">{attachments.map((f,i)=><div key={i} className="flex min-w-0 items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs"><FileText className="size-3"/><span className="max-w-32 truncate">{f.name}</span><button type="button" aria-label={'Remove '+f.name} onClick={()=>setAttachments(a=>a.filter((_,j)=>j!==i))}><X className="size-3"/></button></div>)}</div>}
        <Textarea value={input} onChange={e=>setInput(e.target.value)} aria-label="Ask Sketcher" placeholder="Ask for a diagram, document, or a change…" className="max-h-40 min-h-20 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent" maxLength={12000} disabled={busy} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send();}}}/>
        <div className="flex items-center justify-between"><input type="file" ref={upload} hidden multiple accept=".txt,.md,.csv,.json,.sql,.js,.ts,.py,.yaml,.yml,.xml,.log,.html,.css" onChange={attach}/><IconButton icon={Plus} label="Attach text file" type="button" disabled={busy} onClick={()=>upload.current?.click()}/>{busy?<Button size="icon-sm" type="button" aria-label="Stop generation" onClick={()=>void stop()} disabled={starting&&status==='ready'}><Square className="size-4 fill-current"/></Button>:<Button size="icon-sm" type="submit" aria-label="Send prompt" disabled={(!input.trim()&&!attachments.length)||(limit>0&&used>=limit)}><ArrowUp/></Button>}</div>
      </form>
    </div>
  </>;
}
export default function AgentPanel({fileId,onClose,expanded,onExpand,busy,onBusy,beforeSend,onWorkspace,onSettled}) {
  const [chats,setChats]=useState([]),[active,setActive]=useState(null),[usage,setUsage]=useState(null),[loading,setLoading]=useState(true),[failure,setFailure]=useState('');
  const base='/api/files/'+fileId+'/chats';
  const refresh=useCallback(async()=>{const [list,credits]=await Promise.all([api(base),api('/api/usage')]);setChats(list);setUsage(credits);return list;},[base]);
  const load=useCallback(async()=>{try{const list=await refresh();const c=list[0]?await api('/api/chats/'+list[0].id):await api(base,{method:'POST'});setActive(c);if(!list.length)setChats([c]);}catch(e){setFailure(e.message);}finally{setLoading(false);}},[refresh,base]);
  useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer);},[load]);
  async function select(id){setLoading(true);try{const c=await api('/api/chats/'+id);setActive(c);}catch(e){toast.error(e.message);}finally{setLoading(false);}}
  async function create(){setLoading(true);try{const c=await api(base,{method:'POST'});setChats(old=>[c,...old]);setActive(c);}catch(e){toast.error(e.message);}finally{setLoading(false);}}
  async function remove(id){try{await api('/api/chats/'+id,{method:'DELETE'});const list=await refresh();if(active?.id===id){if(list.length)await select(list[0].id);else await create();}}catch(e){toast.error(e.message);}}
  async function settled(){await onSettled();try{await refresh();}catch{toast.error('Could not refresh chat history.');}}
  return <aside className="flex size-full min-h-0 min-w-0 flex-col bg-background"><header className="flex shrink-0 items-center justify-between gap-1 border-b px-3 py-2.5"><div className="flex min-w-0 items-center gap-2"><Bot className="size-4 shrink-0 text-chart-3 dark:text-chart-1"/><h2 className="truncate text-sm font-semibold">Sketcher agent</h2></div><div className="flex shrink-0 items-center"><IconButton icon={FilePlus} label="New chat" onClick={create} disabled={busy||loading}/><Popover><PopoverTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Chat history" title="Chat history" disabled={busy||loading}/> }><Clock/></PopoverTrigger><PopoverContent align="end" className="w-72"><h3 className="font-medium">Chat history</h3><div className="max-h-72 space-y-1 overflow-auto">{chats.map(c=><div key={c.id} className="flex items-center gap-1 rounded-md hover:bg-muted"><button className="min-w-0 flex-1 truncate px-2 py-2 text-left text-xs" onClick={()=>select(c.id)}>{c.title}</button><IconButton icon={Trash2} label={'Delete '+c.title} onClick={()=>remove(c.id)}/></div>)}{!chats.length&&<p className="text-xs text-muted-foreground">No saved chats.</p>}</div></PopoverContent></Popover><IconButton icon={expanded?Minimize2:Maximize2} label={expanded?'Restore panel':'Expand panel'} disabled={busy} onClick={onExpand}/><IconButton icon={X} label="Close agent" disabled={busy} onClick={onClose}/></div></header>
    {loading?<LoadingState label="Loading agent…"/>:failure?<div className="space-y-3 p-4 text-sm"><p>{failure}</p><Button onClick={()=>{setLoading(true);setFailure('');void load();}}>Retry</Button></div>:active?<Session key={active.id} chat={active} usage={usage} setUsage={setUsage} onBusy={onBusy} beforeSend={beforeSend} onWorkspace={onWorkspace} onSettled={settled}/>:null}
  </aside>;
}
