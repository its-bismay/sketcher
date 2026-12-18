'use client';
import { useEffect, useState } from 'react';
import { Handle, NodeResizer, Position, useUpdateNodeInternals } from '@xyflow/react';
import { ChevronDown, ChevronRight, Database, GripVertical, Plus, X, KeyRound, Link2 } from 'lucide-react';
import { columnTypes, makeColumn, palette, TABLE_WIDTH } from '@/lib/canvas/model';
import { getIcon } from '@/content/icons/registry';
import { useCanvasNode } from '../node-context';
import { cn } from '@/lib/utils';
import { socketConnections } from '@/lib/canvas/connections';

export function RegistryIcon({technology,className}) {
  const entry=getIcon(technology);const Icon=entry?.component||Database;
  return entry?.path?<svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true"><path d={entry.path}/></svg>:<Icon className={className} aria-hidden="true"/>;
}
const color=(data)=>palette.includes(data.color)?data.color:'card';
function Socket({nodeId,id,side,top,readOnly,label}) {
  const {connectionView,activeConnections,setConnectionFocus}=useCanvasNode();
  const wires=socketConnections(connectionView,nodeId,id);
  const active=wires.some(w=>activeConnections?.has(w.id));
  const stroke=wires[0]?.color||'var(--muted-foreground)';
  const focus=()=>setConnectionFocus?.({node:nodeId,handles:[id]});
  return <Handle type={side==='left'?'target':'source'} position={side==='left'?Position.Left:Position.Right} id={id} isConnectable={!readOnly}
    title={wires.length?wires.map(w=>w.sourceLabel+' → '+w.targetLabel).join('\n'):label}
    aria-label={label} className={cn('sketcher-socket',wires.length&&'sketcher-socket-linked',active&&'sketcher-socket-active')}
    style={{top,background:wires.length?stroke:'var(--card)',borderColor:stroke}}
    onPointerEnter={focus} onPointerLeave={()=>setConnectionFocus?.(null)}/>;
}
function handles(readOnly,nodeId,label) {return <><Socket nodeId={nodeId} id="in" side="left" readOnly={readOnly} label={label+' input'}/><Socket nodeId={nodeId} id="out" side="right" readOnly={readOnly} label={label+' output'}/></>;}

function Inline({value,onChange,readOnly,className='',label='Label',multiline=false}) {
  const [draft,setDraft]=useState(null);
  if(readOnly)return <span title={value} className={cn('whitespace-pre-wrap break-words',className)}>{value}</span>;
  const props={value:draft??value??'',title:value,maxLength:label==='Table name'||label.startsWith('Column ')?160:4000, 'aria-label':label,className:cn('nodrag nopan nowheel min-w-0 bg-transparent outline-none focus:ring-1 focus:ring-ring rounded-sm',className),onChange:e=>setDraft(e.target.value),onBlur:()=>{if(draft!==null&&draft!==value)onChange(draft.trim()||value||'Untitled');setDraft(null);},onKeyDown:e=>{if(e.key==='Enter'&&!multiline){e.preventDefault();e.currentTarget.blur();}if(e.key==='Escape'){setDraft(null);e.currentTarget.blur();}}};
  return multiline?<textarea {...props}/>:<input {...props}/>;
}
export function DatabaseNode({id,data,selected}) {
  const {readOnly,update,nodes,connectionView,activeConnections,setConnectionFocus}=useCanvasNode();
  const updateInternals=useUpdateNodeInternals();
  const [dragging,setDragging]=useState(null);
  const columns=data.columns||[];
  const handleKey=columns.map(c=>c.id+":"+!!c.fk).join("|");
  useEffect(()=>{updateInternals(id);},[id,handleKey,data.collapsed,updateInternals]);
  const patch=(patch)=>update(id,patch);
  const change=(colId,changes)=>patch({columns:columns.map(c=>c.id===colId?{...c,...changes}:c)});
  const references=nodes.filter(n=>n.type==='dbTable').flatMap(n=>(n.data.columns||[]).map(c=>({tableId:n.id,columnId:c.id,label:n.data.name+'.'+c.name,type:c.type,key:c.pk||c.unique,ref:c.ref})));
  return <div style={{width:TABLE_WIDTH}} className={cn('rounded-lg border bg-card text-card-foreground shadow-sm',selected&&!readOnly&&'ring-2 ring-chart-3')}>
    <div className="flex h-10 items-center gap-2 rounded-t-lg border-b px-3" style={{background:'color-mix(in oklch, var(--'+color(data)+') 25%, var(--card))'}}>
      <Database className="size-4 shrink-0 text-chart-3 dark:text-chart-1"/>
      <Inline value={data.name} label="Table name" onChange={name=>patch({name})} readOnly={readOnly} className="flex-1 font-semibold text-sm"/>
      {!readOnly&&<button type="button" className="nodrag rounded hover:bg-muted p-1" aria-label={data.collapsed?'Expand table':'Collapse table'} onClick={()=>patch({collapsed:!data.collapsed})}>{data.collapsed?<ChevronRight size={14}/>:<ChevronDown size={14}/>}</button>}
    </div>
    {columns.map(col=>{
      const left='col-'+col.id+'-l',right='col-'+col.id+'-r';
      const wires=[...socketConnections(connectionView,id,left),...socketConnections(connectionView,id,right)];
      const active=wires.some(w=>activeConnections?.has(w.id));
      return <div key={col.id} className={cn('relative border-b',data.collapsed?'h-2.5':'',active&&'bg-chart-1/20')}
        onPointerEnter={()=>{if(wires.length)setConnectionFocus?.({node:id,handles:[left,right]});}} onPointerLeave={()=>setConnectionFocus?.(null)}>
      <Socket nodeId={id} id={left} side="left" top={data.collapsed?5:18} readOnly={readOnly} label={data.name+'.'+col.name+' incoming connections'}/>
      {!data.collapsed&&<><div className="flex h-9 items-center gap-1.5 px-3 text-[11px] font-mono">
        {!readOnly&&<button className="nodrag cursor-grab text-muted-foreground" type="button" title="Drag to reorder column" draggable onDragStart={e=>{setDragging(col.id);e.dataTransfer.setData('text/plain',col.id);e.dataTransfer.effectAllowed='move';}} onDragEnd={()=>setDragging(null)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const from=columns.findIndex(c=>c.id===(dragging||e.dataTransfer.getData('text/plain')));const to=columns.findIndex(c=>c.id===col.id);if(from>=0&&from!==to){const next=[...columns];next.splice(to,0,next.splice(from,1)[0]);patch({columns:next});}setDragging(null);}} aria-label={'Reorder '+col.name}><GripVertical size={12}/></button>}
        {col.pk?<KeyRound size={12} className="text-chart-3 dark:text-chart-1 shrink-0"/>:col.fk?<Link2 size={12} className="text-chart-3 dark:text-chart-1 shrink-0"/>:null}
        <Inline value={col.name} label={'Column '+col.name} onChange={name=>change(col.id,{name})} readOnly={readOnly} className="flex-1 w-24 truncate"/>
        {readOnly?<span className="text-muted-foreground">{col.type}</span>:<select aria-label={'Type for '+col.name} className="nodrag nopan nowheel w-[76px] shrink-0 rounded bg-background px-1 py-0.5 text-muted-foreground" value={col.type} onChange={e=>change(col.id,{type:e.target.value})}>{columnTypes.map(t=><option key={t}>{t}</option>)}</select>}
        {['pk','fk','notNull','unique'].map((key,i)=>readOnly?(col[key]&&<span key={key} className="rounded bg-muted px-1">{['PK','FK','NN','U'][i]}</span>):<button key={key} type="button" className={cn('nodrag rounded border px-1 py-0.5 text-[9px]',col[key]?'bg-chart-1/30 border-chart-2':'text-muted-foreground border-transparent hover:border-border')} title={['Primary key','Foreign key','Not null','Unique'][i]} aria-label={['Primary key','Foreign key','Not null','Unique'][i]+' '+col.name} aria-pressed={!!col[key]} onClick={()=>change(col.id,key==='fk'&&col.fk?{fk:false,ref:undefined}:{[key]:!col[key]})}>{['PK','FK','NN','U'][i]}</button>)}
        {!readOnly&&<button className="nodrag text-muted-foreground hover:text-destructive" aria-label={'Delete '+col.name} onClick={()=>patch({columns:columns.filter(c=>c.id!==col.id)})}><X size={12}/></button>}
      </div>
      {col.fk&&<div className="flex h-8 items-start px-3">{readOnly?<span className="block w-full truncate rounded border px-2 py-1 text-[11px] text-muted-foreground" title={references.find(r=>r.tableId===col.ref?.tableId&&r.columnId===col.ref?.columnId)?.label}>{references.find(r=>r.tableId===col.ref?.tableId&&r.columnId===col.ref?.columnId)?.label||'No reference'}</span>:<select className="nodrag nopan nowheel w-full rounded border bg-background px-2 py-1 text-[11px]" aria-label={'Reference for '+col.name} value={col.ref?col.ref.tableId+'|'+col.ref.columnId:''} onChange={e=>{const [tableId,columnId]=e.target.value.split('|');const target=references.find(r=>r.tableId===tableId&&r.columnId===columnId);change(col.id,target?{ref:{tableId,columnId},type:target.type}:{ref:undefined});}}><option value="">Select referenced column</option>{references.filter(r=>(r.tableId!==id||r.columnId!==col.id)&&(r.key||col.ref?.tableId===r.tableId&&col.ref.columnId===r.columnId)&&!(r.ref?.tableId===id&&r.ref.columnId===col.id)).map(r=><option key={r.tableId+'|'+r.columnId} value={r.tableId+'|'+r.columnId}>{r.label}</option>)}</select>}</div>}</>}
      <Socket nodeId={id} id={right} side="right" top={data.collapsed?5:18} readOnly={readOnly} label={data.name+'.'+col.name+' outgoing connections'}/>
    </div>;})}
    {!readOnly&&!data.collapsed&&<button className="nodrag flex h-9 w-full items-center gap-1.5 px-3 text-xs text-muted-foreground hover:text-foreground" onClick={()=>patch({columns:[...columns,makeColumn('column_'+(columns.length+1))]})}><Plus size={13}/> Add column</button>}
  </div>;
}
export function GraphicNode({id,data,selected,type}) {
  const {readOnly,update,checkpoint}=useCanvasNode();
  const icon=type==='iconNode',group=type==='groupNode',sticky=type==='stickyNode',text=type==='textNode';
  const shape=data.shape;
  return <div className="relative size-full min-h-8 min-w-12">
    {!readOnly&&<NodeResizer isVisible={selected} minWidth={80} minHeight={40} onResizeStart={checkpoint} lineStyle={{borderColor:'var(--chart-3)'}} handleStyle={{background:'var(--chart-1)',borderColor:'var(--chart-3)'}}/>}
    <div className={cn('relative flex size-full min-h-8 flex-col items-center justify-center gap-2 p-3 text-center text-card-foreground',group?'items-start justify-start rounded-lg border border-dashed':text?'':shape==='ellipse'?'rounded-[50%] border':shape==='diamond'?'': 'rounded-lg border',selected&&!readOnly&&'ring-1 ring-chart-3',data.dashed&&'border-dashed')} style={{background:group?'color-mix(in oklch,var(--muted) 30%,transparent)':text||shape==='diamond'?'transparent':'color-mix(in oklch,var(--'+color(data)+') '+(sticky?'38%':'20%')+',var(--card))'}}>
      {shape==='diamond'&&<svg aria-hidden className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="50,1 99,50 50,99 1,50" fill={'var(--'+color(data)+')'} stroke="var(--border)" strokeWidth="1.5" strokeDasharray={data.dashed?'5 4':undefined} vectorEffect="non-scaling-stroke"/></svg>}
      {!group&&handles(readOnly,id,data.label||type)}
      {icon&&<RegistryIcon technology={data.technology} className="relative size-9 text-chart-3 dark:text-chart-1"/>}
      <div className="relative w-full" style={{fontSize:Math.min(48,Math.max(10,Number(data.fontSize)||13))}}><Inline label={group?'Frame name':'Node label'} value={data.label} onChange={label=>update(id,{label})} readOnly={readOnly} multiline={sticky||text||icon} className={cn('w-full text-center',group&&'text-left font-semibold',sticky&&'text-left min-h-16 resize-none',text&&'resize-none',icon&&'resize-none leading-tight min-h-8 max-h-12')}/></div>
    </div>
  </div>;
}
export const editorNodeTypes={dbTable:DatabaseNode,iconNode:GraphicNode,shapeNode:GraphicNode,textNode:GraphicNode,stickyNode:GraphicNode,groupNode:GraphicNode};
