'use client';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, Background } from '@xyflow/react';
import { useElementSize } from '@/hooks/use-element-size';
import { NodeContext } from '@/components/canvas/node-context';
import { editorEdgeTypes } from '@/components/canvas/edges/sketch-edge';
import { connectionIndex } from '@/lib/canvas/connections';
import { previewNodeTypes } from '@/components/canvas/nodes/preview-nodes';
import { Maximize2, MousePointer2, Square, Circle, Type, Plus, Database, Network } from 'lucide-react';
const tools = [MousePointer2,Plus,Square,Circle,Type,Database,Network];
export const DemoCanvas = memo(function DemoCanvas({ scenario, elapsed, compact = false }) {
  const [host,size] = useElementSize();
  const [instance, setInstance] = useState(null);
  const fitOptions = useRef(compact ? {padding:'14px',maxZoom:1.15} : {padding:{left:'52px',right:'18px',top:'20px',bottom:'20px'},maxZoom:1.15});
  const onInit = useCallback(flow => setInstance(flow), []);
  useEffect(() => {
    if (!instance || !size) return;
    const frame=requestAnimationFrame(()=>void instance.fitView(fitOptions.current));
    return ()=>cancelAnimationFrame(frame);
  }, [instance,size]);
  // The timeline ticks every 80ms, but the graph only changes at reveal milestones.
  const visibleNodes = scenario.nodes.filter(node => elapsed >= node.at).length;
  const visibleEdges = scenario.edges.filter(edge => elapsed >= edge.at).length;
  const nodes = useMemo(() => scenario.nodes.map(({at,...node}, index) => ({...node,data:{...node.data,visible:index < visibleNodes},draggable:false,selectable:false})), [scenario, visibleNodes]);
  const allEdges = useMemo(()=>scenario.edges.map(({at,...edge})=>{
    const source=scenario.nodes.find(n=>n.id===edge.source),target=scenario.nodes.find(n=>n.id===edge.target);
    const relation=source?.type==='dbTable'&&target?.type==='dbTable';
    return {...edge,type:relation?'dbRelation':'sketchEdge',data:relation?{cardinality:'1:N'}:{arrow:true},animated:false,selectable:false};
  }),[scenario]);
  const edges=useMemo(()=>allEdges.slice(0,visibleEdges),[allEdges,visibleEdges]);
  // Keep wire colors stable for the entire scene as agent steps reveal connections.
  const connectionView=useMemo(()=>connectionIndex(scenario.nodes,allEdges),[scenario,allEdges]);
  const obstacles=useMemo(()=>scenario.nodes.map(n=>({id:n.id,...n.position,width:n.type==='dbTable'?196:120,height:n.type==='dbTable'?64+n.data.columns.length*32:98})),[scenario]);
  const context=useMemo(()=>({connectionView,obstacles,readOnly:true}),[connectionView,obstacles]);
  return <div className="sketcher-preview relative h-full min-h-0 w-full overflow-hidden bg-background" ref={host} aria-label="Animated architecture diagram" inert>
    <NodeContext.Provider value={context}>{size&&<div style={size}><ReactFlow nodes={nodes} edges={edges} nodeTypes={previewNodeTypes} edgeTypes={editorEdgeTypes} onInit={onInit} fitView fitViewOptions={compact?{padding:'14px',maxZoom:1.15}:{padding:{left:'52px',right:'18px',top:'20px',bottom:'20px'},maxZoom:1.15}} minZoom={0.15} maxZoom={2} nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false} edgesFocusable={false} panOnDrag={false} panOnScroll={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} proOptions={{hideAttribution:true}}>
      <Background color="var(--border)" gap={17} size={1.1}/>
    </ReactFlow></div>}</NodeContext.Provider>
    {!compact && <><div className="absolute left-3 top-4 flex flex-col gap-0.5 rounded-lg border bg-card p-1 shadow-xs" aria-hidden="true">{tools.map((Icon,i)=><div key={i} className={`grid size-7 place-items-center rounded ${i===0?'bg-muted text-foreground':'text-muted-foreground'}`}><Icon size={14}/></div>)}</div><div className="absolute bottom-3 right-3 flex items-center gap-2 rounded-md border bg-card px-2 py-1 text-[10px] text-muted-foreground"><Maximize2 size={12}/> Fit view</div></>}
  </div>;
});
