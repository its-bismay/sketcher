'use client';
import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { RegistryIcon } from './nodes/editor-nodes';
import { searchIcons } from '@/content/icons/registry';

export function IconPicker({open,onOpenChange,onChoose}) {
  const [query,setQuery]=useState('');
  const results=searchIcons(query);
  const groups=Object.groupBy(results,i=>i.category);
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="sm:max-w-xl"><DialogHeader><DialogTitle>Technology icons</DialogTitle><DialogDescription>Choose an icon, then click the canvas to place it.</DialogDescription></DialogHeader><Input aria-label="Search technology icons" placeholder="Search databases, cloud, frameworks…" value={query} onChange={e=>setQuery(e.target.value)}/><div className="max-h-[50vh] overflow-auto space-y-4">{Object.entries(groups).map(([category,items])=><section key={category}><h3 className="mb-2 text-xs font-medium text-muted-foreground">{category}</h3><div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{items.map(i=><button key={i.id} onClick={()=>{onChoose(i);onOpenChange(false);}} className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-md border p-2 text-xs hover:bg-muted"><RegistryIcon technology={i.id} className="size-6 text-chart-3 dark:text-chart-1"/><span className="break-all text-center">{i.label}</span></button>)}</div></section>)}{!results.length&&<p className="py-8 text-center text-sm text-muted-foreground">No matching icons.</p>}</div></DialogContent></Dialog>;
}
