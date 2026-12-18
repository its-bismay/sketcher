'use client';
import { palette } from '@/lib/canvas/model';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal } from 'lucide-react';

export function Inspector({node,edge,onNode,onEdge}) {
  if(!node&&!edge)return null;
  return <Popover><PopoverTrigger render={<Button variant="outline" size="icon-sm" aria-label="Element properties"/>}><SlidersHorizontal/></PopoverTrigger><PopoverContent align="end" className="w-64">
    <h3 className="font-semibold">Properties</h3>
    {node?<><label className="text-xs text-muted-foreground">Fill</label><div className="flex flex-wrap gap-2">{palette.map(color=><button key={color} aria-label={'Color '+color} aria-pressed={node.data.color===color} onClick={()=>onNode(node.id,{color})} style={{background:'var(--'+color+')'}} className="size-7 rounded-md border ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-ring"/>)}</div>{node.type!=='dbTable'&&<><label className="text-xs">Font size<Input type="number" min={10} max={48} value={node.data.fontSize||13} onChange={e=>onNode(node.id,{fontSize:Math.min(48,Math.max(10,Number(e.target.value)||10))})}/></label><label className="flex items-center gap-2"><input type="checkbox" checked={!!node.data.dashed} onChange={e=>onNode(node.id,{dashed:e.target.checked})}/> Dashed border</label></>}</>:<>
      <label className="text-xs">Label<Input value={edge.data?.label||''} onChange={e=>onEdge(edge.id,{label:e.target.value})}/></label>
      {edge.type==='dbRelation'?<label className="text-xs">Cardinality<select className="mt-1 w-full rounded border bg-background p-2" value={edge.data?.cardinality||'N:1'} onChange={e=>onEdge(edge.id,{cardinality:e.target.value})}>{['1:1','1:N','N:1','N:M'].map(v=><option key={v}>{v}</option>)}</select></label>:<label className="flex items-center gap-2"><input type="checkbox" checked={edge.data?.arrow!==false} onChange={e=>onEdge(edge.id,{arrow:e.target.checked})}/> Arrowhead</label>}
      <label className="flex items-center gap-2"><input type="checkbox" checked={!!edge.data?.dashed} onChange={e=>onEdge(edge.id,{dashed:e.target.checked})}/> Dashed line</label>
    </>}
  </PopoverContent></Popover>;
}
