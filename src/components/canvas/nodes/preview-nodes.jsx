'use client';
import { Handle, Position } from '@xyflow/react';
import { motion, useReducedMotion } from 'motion/react';
import { Database, Server, Workflow, Network, ChevronDown, KeyRound, Link2 } from 'lucide-react';
import { siPostgresql, siRedis, siMongodb, siApachekafka } from 'simple-icons';

const brandIcons = { postgres:siPostgresql, redis:siRedis, mongo:siMongodb, kafka:siApachekafka };
const otherIcons = { api: Network, worker:Server, queue:Workflow };
export function TechIcon({ technology, className }) {
  const brand = brandIcons[technology];
  const Icon = otherIcons[technology] ?? Database;
  return brand ? <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true"><path d={brand.path}/></svg> : <Icon className={className} aria-hidden="true"/>;
}
function Enter({ visible, children }) {
  const reducedMotion = useReducedMotion();
  return <motion.div initial={false} animate={{opacity:visible?1:0,scale:visible?1:0.92}} transition={reducedMotion?{duration:0}:{type:'spring',stiffness:300,damping:24}}>{children}</motion.div>;
}
export function TableNode({ data }) {
  return <Enter visible={data.visible ?? true}><div className="w-[196px] rounded-lg border bg-card text-card-foreground shadow-sm overflow-visible">
    <div className="flex items-center gap-2 rounded-t-[inherit] border-b bg-chart-1/25 px-3 py-2 text-[13px] font-semibold"><Database size={14} className="text-chart-3 dark:text-chart-1"/>{data.name}<ChevronDown size={12} className="ml-auto text-muted-foreground"/></div>
    {data.columns.map(col=><div key={col.id} className="relative flex h-8 items-center gap-1.5 border-b px-3 font-mono text-[10px]">
      <Handle type="target" position={Position.Left} id={`col-${col.id}-l`} isConnectable={false}/>
      {col.pk?<KeyRound size={11} className="shrink-0 text-chart-3 dark:text-chart-1"/>:col.fk?<Link2 size={11} className="shrink-0 text-chart-3 dark:text-chart-1"/>:<span className="w-[11px]"/>}
      <span className="min-w-0 truncate">{col.name}</span><span className="ml-auto text-muted-foreground">{col.type}</span>
      {(col.pk||col.fk)&&<span className="rounded bg-muted px-1 text-[8px] font-semibold">{col.pk?'PK':'FK'}</span>}
      <Handle type="source" position={Position.Right} id={`col-${col.id}-r`} isConnectable={false}/>
    </div>)}
    <div className="px-3 py-2 text-[10px] text-muted-foreground">+ Add column</div>
  </div></Enter>;
}
export function IconNode({ data }) {
  return <Enter visible={data.visible ?? true}><div className="flex w-[120px] flex-col items-center gap-2 rounded-lg border bg-card p-4 text-card-foreground shadow-sm">
    <Handle type="target" position={Position.Left} id="in" isConnectable={false}/><TechIcon technology={data.technology} className="size-8 text-chart-3 dark:text-chart-1"/><span className="text-center text-[11px] font-medium">{data.label}</span><Handle type="source" position={Position.Right} id="out" isConnectable={false}/>
  </div></Enter>;
}
export const previewNodeTypes = { dbTable:TableNode, iconNode:IconNode };
