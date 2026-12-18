'use client';
import { useState } from 'react';
import { Download,LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';

function download(data,name,type) {
  const url=typeof data==='string'&&data.startsWith('data:')?data:URL.createObjectURL(new Blob([data],{type}));
  const link=document.createElement('a');link.href=url;link.download=name;link.click();
  if(url.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function ExportMenu({file,editorRef,open,setOpen,shared=false}) {
  const [busy,setBusy]=useState(false),[scope,setScope]=useState('both'),[format,setFormat]=useState('a4'),[orientation,setOrientation]=useState('auto');
  const [name,setName]=useState(null),[titleHeader,setTitleHeader]=useState(true),[pageNumbers,setPageNumbers]=useState(true),[exportDate,setExportDate]=useState(false);
  const filename=(name??file.title).replace(/[\\/:*?"<>|]/g,'_').trim()||'Sketcher';
  async function run(type){
    setBusy(true);
    const notification=toast.loading('Preparing export…');
    try {
      if(type==='pdf'){const {buildPdf}=await import('@/lib/export/buildPdf');const pdf=await buildPdf({file,scope,format,orientation,titleHeader,pageNumbers,exportDate});pdf.save(filename+'.pdf');setOpen(false);}
      else if(type==='json')download(JSON.stringify({title:file.title,canvas:file.canvas,document:file.document},null,2),filename+'.json','application/json');
      else if(type==='markdown'){
        let editor=editorRef.current;if(!editor){const {BlockNoteEditor}=await import('@blocknote/core');editor=BlockNoteEditor.create({initialContent:file.document.length?file.document:undefined});}
        download(editor.blocksToMarkdownLossy(),filename+'.md','text/markdown');
      }else{const {canvasToImage}=await import('@/lib/export/canvasToImage');const image=await canvasToImage(file.canvas,type);download(image.data,filename+'.'+type);}
      toast.success('Export downloaded.',{id:notification});
    }catch(error){toast.error(error.message||'Export failed.',{id:notification});}finally{setBusy(false);}
  }
  return <><DropdownMenu><DropdownMenuTrigger render={<Button variant="outline" size="sm" disabled={busy}/> }>{busy?<LoaderCircle className="animate-spin motion-reduce:animate-none"/>:<Download/>} {busy?'Exporting…':'Export'}</DropdownMenuTrigger><DropdownMenuContent align="end" className="min-w-40">{[['PNG','png'],['SVG','svg'],...(!shared?[['JSON','json'],['Markdown','markdown']]:[])].map(([label,type])=><DropdownMenuItem key={type} onClick={()=>void run(type)}>{label}</DropdownMenuItem>)}<DropdownMenuItem onClick={()=>setOpen(true)}>PDF…</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    <Dialog open={open} onOpenChange={v=>{if(!busy)setOpen(v);}}><DialogContent><DialogHeader><DialogTitle>Export PDF</DialogTitle><DialogDescription>Export in the light theme.</DialogDescription></DialogHeader><div className="space-y-3"><label className="block text-xs">Scope<select className="mt-1 w-full rounded border bg-background p-2" value={scope} onChange={e=>{setScope(e.target.value);if(e.target.value!=='canvas'&&format==='fit')setFormat('a4');}}><option value="both">Document + Canvas</option><option value="document">Document only</option><option value="canvas">Canvas only</option></select></label><label className="block text-xs">Page size<select className="mt-1 w-full rounded border bg-background p-2" value={format} onChange={e=>setFormat(e.target.value)}><option value="a4">A4</option><option value="letter">Letter</option>{scope==='canvas'&&<option value="fit">Fit to diagram</option>}</select></label><label className="block text-xs">Orientation<select className="mt-1 w-full rounded border bg-background p-2" value={orientation} onChange={e=>setOrientation(e.target.value)}><option value="auto">Auto</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label><label className="block text-xs">File name<Input value={name??file.title} onChange={e=>setName(e.target.value)} /></label><div className="space-y-2">{[['Title header',titleHeader,setTitleHeader],['Page numbers',pageNumbers,setPageNumbers],['Export date',exportDate,setExportDate]].map(([label,value,set])=><label key={label} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>{label}</label>)}</div></div><DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setOpen(false)}>Cancel</Button><Button disabled={busy} onClick={()=>run('pdf')}>{busy?'Exporting…':'Download PDF'}</Button></DialogFooter></DialogContent></Dialog></>;
}
