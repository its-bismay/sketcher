'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api-client';

/** Serialize writes so slow responses cannot overwrite newer edits from this tab. */
export function useAutosave(fileId,enabled=true) {
  const pending=useRef({}),timer=useRef(null),inFlight=useRef(null),active=useRef(true);
  const [status,setStatus]=useState('Saved');
  const flush=useCallback(async function flushPending(){
    if(!enabled)return true;
    clearTimeout(timer.current);
    if(inFlight.current){await inFlight.current;if(Object.keys(pending.current).length)return flushPending();return true;}
    if(!Object.keys(pending.current).length)return true;
    const data=pending.current;pending.current={};if(active.current)setStatus('Saving…');
    const request=api('/api/files/'+fileId,{method:'PATCH',data}).then(()=>{if(active.current){setStatus(Object.keys(pending.current).length?'Unsaved':'Saved');toast.dismiss('save-'+fileId);}return true;}).catch(()=>{pending.current={...data,...pending.current};if(active.current){setStatus('Save failed');toast.error('Changes could not be saved.',{id:'save-'+fileId,description:'Your edits are still here. Click Retry to save again.',action:{label:'Retry',onClick:()=>void flushPending()}});}return false;});
    inFlight.current=request;
    const ok=await request;inFlight.current=null;
    if(ok&&Object.keys(pending.current).length)return flushPending();
    return ok;
  },[fileId,enabled]);
  const schedule=useCallback(changes=>{
    if(!enabled)return;pending.current={...pending.current,...changes};setStatus('Unsaved');clearTimeout(timer.current);timer.current=setTimeout(()=>void flush(),800);
  },[enabled,flush]);
  useEffect(()=>{
    active.current=true;
    function leave(){if(!enabled||inFlight.current||!Object.keys(pending.current).length)return;const body=JSON.stringify(pending.current);if(new TextEncoder().encode(body).length<60_000)void fetch('/api/files/'+fileId,{method:'PATCH',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{});}
    function beforeUnload(e){if(inFlight.current||Object.keys(pending.current).length){leave();e.preventDefault();e.returnValue='';}}
    function visibility(){if(document.visibilityState==='hidden')void flush();}
    window.addEventListener('beforeunload',beforeUnload);window.addEventListener('pagehide',leave);document.addEventListener('visibilitychange',visibility);
    return ()=>{active.current=false;clearTimeout(timer.current);window.removeEventListener('beforeunload',beforeUnload);window.removeEventListener('pagehide',leave);document.removeEventListener('visibilitychange',visibility);void flush();};
  },[enabled,fileId,flush]);
  return {status,schedule,flush};
}
