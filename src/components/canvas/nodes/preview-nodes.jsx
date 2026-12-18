'use client';
import { Handle, Position } from '@xyflow/react';
import { motion, useReducedMotion } from 'motion/react';
import { socketConnections } from '@/lib/canvas/connections';
import { useCanvasNode } from '../node-context';
import { Database, ChevronDown, KeyRound, Link2 } from 'lucide-react';

export { RegistryIcon as TechIcon } from "./editor-nodes";
import { RegistryIcon as TechIcon } from "./editor-nodes";
function Enter({ visible, children }) {
  const reducedMotion = useReducedMotion();
  return <motion.div initial={false} animate={{opacity:visible?1:0}} transition={reducedMotion?{duration:0}:{duration:.25}}>{children}</motion.div>;
}
function PreviewSocket({node,id,type,position}){
  const {connectionView}=useCanvasNode();
  const color=socketConnections(connectionView,node,id)[0]?.color;
  return <Handle type={type} position={position} id={id} isConnectable={false} style={color?{background:color}:undefined}/>;
}
export function TableNode({ id, data }) {
  return <Enter visible={data.visible ?? true}><div className="w-[196px] rounded-lg border bg-card text-card-foreground shadow-sm overflow-visible">
    <div className="flex items-center gap-2 rounded-t-[inherit] border-b bg-chart-1/25 px-3 py-2 text-[13px] font-semibold"><Database size={14} className="text-chart-3 dark:text-chart-1"/>{data.name}<ChevronDown size={12} className="ml-auto text-muted-foreground"/></div>
    {data.columns.map(col=><div key={col.id} className="relative flex h-8 items-center gap-1.5 border-b px-3 font-mono text-[10px]">
      <PreviewSocket node={id} type="target" position={Position.Left} id={`col-${col.id}-l`}/>
      {col.pk?<KeyRound size={11} className="shrink-0 text-chart-3 dark:text-chart-1"/>:col.fk?<Link2 size={11} className="shrink-0 text-chart-3 dark:text-chart-1"/>:<span className="w-[11px]"/>}
      <span className="min-w-0 truncate">{col.name}</span><span className="ml-auto text-muted-foreground">{col.type}</span>
      {(col.pk||col.fk)&&<span className="rounded bg-muted px-1 text-[8px] font-semibold">{col.pk?'PK':'FK'}</span>}
      <PreviewSocket node={id} type="source" position={Position.Right} id={`col-${col.id}-r`}/>
    </div>)}
    <div className="px-3 py-2 text-[10px] text-muted-foreground">+ Add column</div>
  </div></Enter>;
}
export function IconNode({ id,data }) {
  return <Enter visible={data.visible ?? true}><div className="flex w-[120px] flex-col items-center gap-2 rounded-lg border bg-card p-4 text-card-foreground shadow-sm">
    <PreviewSocket node={id} type="target" position={Position.Left} id="in"/><TechIcon technology={data.technology} className="size-8 text-chart-3 dark:text-chart-1"/><span className="text-center text-[11px] font-medium">{data.label}</span><PreviewSocket node={id} type="source" position={Position.Right} id="out"/>
  </div></Enter>;
}
export const previewNodeTypes = { dbTable:TableNode, iconNode:IconNode };
