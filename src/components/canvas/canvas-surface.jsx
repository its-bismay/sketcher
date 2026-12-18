'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, ReactFlowProvider, Background, MiniMap, NodeChangeset, EdgeChangeset, useReactFlow, SelectionMode, useViewport, ConnectionLineType } from '@xyflow/react';
import { MousePointer2, Square, Circle, Diamond, ArrowUpRight, Minus, Type, StickyNote, Database, Shapes, Frame, Undo2, Redo2, Maximize, Map, Grid2X2, Group, WandSparkles, Plus, Copy, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useElementSize } from '@/hooks/use-element-size';
import { LoadingState } from '@/components/ui/loading-state';
import { Button } from '@/components/ui/button';
import { NodeContext } from './node-context';
import { editorNodeTypes } from './nodes/editor-nodes';
import { editorEdgeTypes } from './edges/sketch-edge';
import { IconPicker } from './icon-picker';
import { Inspector } from './inspector';
import { makeNode, updateNodeData, connectCanvas, deleteCanvasElements, copySelection, pasteSelection, groupSelection, persistedCanvas, TABLE_WIDTH } from '@/lib/canvas/model';
import { autoLayout } from '@/lib/canvas/autoLayout';
import { connectionIndex, focusedEdges, nodeObstacles } from '@/lib/canvas/connections';

const tools=[['select','V',MousePointer2,'Select'],['table','B',Database,'Database table'],['icon','I',Shapes,'Technology icon'],['rectangle','R',Square,'Rectangle'],['ellipse','O',Circle,'Ellipse'],['diamond','',Diamond,'Diamond'],['arrow','A',ArrowUpRight,'Arrow'],['line','L',Minus,'Line'],['text','T',Type,'Text'],['note','N',StickyNote,'Sticky note'],['frame','F',Frame,'Frame']];
function ToolButton({icon:Icon,label,shortcut,active,onClick,disabled}) {
  return <Button size="icon-sm" variant={active?'secondary':'ghost'} className="relative size-9 shrink-0" aria-label={label+(shortcut?' ('+shortcut+')':'')} title={label+(shortcut?' ('+shortcut+')':'')} aria-pressed={active} onClick={onClick} disabled={disabled}><Icon className="size-4"/>{shortcut&&<span className="absolute bottom-0.5 right-0.5 text-[8px] leading-none text-muted-foreground">{shortcut}</span>}</Button>;
}
export function CanvasSurface(props) {
  const [host,size]=useElementSize();
  return <div ref={host} className="relative size-full min-h-0 min-w-0 overflow-hidden">
    {size?<div style={size}><ReactFlowProvider><CanvasInner {...props}/></ReactFlowProvider></div>:<LoadingState label="Loading canvas…"/>}
  </div>;
}
function CanvasInner({canvas,onChange,readOnly=false,exportMode=false,controllerRef,onReady}) {
  const flow=useReactFlow(),viewport=useViewport();
  const host=useRef(null),latest=useRef(canvas),undo=useRef([]),redo=useRef([]),clipboard=useRef(null),drawStart=useRef(null),tool=useRef('select');
  const [mode,setMode]=useState('select'),[picked,setPicked]=useState(null),[iconOpen,setIconOpen]=useState(false),[mini,setMini]=useState(false),[snap,setSnap]=useState(false),[historyCounts,setHistoryCounts]=useState([0,0]);
  const [connectionStart,setConnectionStart]=useState(null);
  const [connectionFocus,setConnectionFocus]=useState(null);
  const connectionView=useMemo(()=>connectionIndex(canvas.nodes,canvas.edges),[canvas.nodes,canvas.edges]);
  const obstacles=useMemo(()=>nodeObstacles(canvas.nodes),[canvas.nodes]);
  const displayNodes=useMemo(()=>canvas.nodes.map(n=>n.type==='dbTable'?{...n,width:TABLE_WIDTH,height:undefined,style:{...n.style,width:TABLE_WIDTH,height:undefined}}:n),[canvas.nodes]);
  const traces=useMemo(()=>exportMode?[]:focusedEdges(connectionView,canvas.edges,connectionFocus),[connectionView,canvas.edges,connectionFocus,exportMode]);
  const activeConnections=useMemo(()=>new Set(traces.map(e=>e.id)),[traces]);
  // React Flow derives keyboard-accessible names from the live graph.
  const displayEdges=useMemo(()=>canvas.edges.map(edge=>{
    const wire=connectionView.byEdge.get(edge.id);
    return wire?{...edge,ariaLabel:wire.sourceLabel+' to '+wire.targetLabel+(wire.cardinality?', '+wire.cardinality:'')}:edge;
  }),[canvas.edges,connectionView]);
  useLayoutEffect(()=>{latest.current=canvas;},[canvas]);
  const checkpoint=useCallback(()=>{undo.current=[...undo.current.slice(-49),structuredClone(persistedCanvas(latest.current))];redo.current=[];setHistoryCounts([undo.current.length,redo.current.length]);},[]);
  const apply=useCallback((operation,record=true)=>{if(readOnly)return;const old=latest.current;const next=operation(old);if(next===old)return;if(record)checkpoint();latest.current=next;onChange(next);},[readOnly,checkpoint,onChange]);
  const selectTool=useCallback(value=>{if(value==='icon'){setIconOpen(true);return;}tool.current=value;setMode(value);setConnectionStart(null);},[]);
  function history(back) {
    const from=back?undo.current:redo.current,to=back?redo.current:undo.current;
    if(!from.length)return;
    to.push(structuredClone(persistedCanvas(latest.current)));const next=from.pop();
    latest.current=next;onChange(next);setHistoryCounts([undo.current.length,redo.current.length]);
  }
  function place(position,end) {
    const value=tool.current;
    if(value==='select'||value==='arrow'||value==='line')return;
    const node=makeNode(value,position,picked||{});
    if(end&&['rectangle','ellipse','diamond','frame','note','text'].includes(value)){
      const w=Math.abs(end.x-position.x),h=Math.abs(end.y-position.y);
      if(w>12&&h>12){node.position={x:Math.min(end.x,position.x),y:Math.min(end.y,position.y)};node.style={width:Math.max(80,w),height:Math.max(40,h)};}
    }
    apply(c=>({...c,nodes:[...c.nodes.map(n=>({...n,selected:false})),{...node,selected:true}]}));selectTool('select');
  }
  function keyDown(e) {
    if(readOnly||e.target.closest('input,textarea,select,[contenteditable="true"]'))return;
    const cmd=e.metaKey||e.ctrlKey,key=e.key.toLowerCase();
    if(cmd&&key==='z'){e.preventDefault();history(!e.shiftKey);return;}
    if(cmd&&key==='y'){e.preventDefault();history(false);return;}
    if(cmd&&key==='c'){clipboard.current=copySelection(latest.current);return;}
    if(cmd&&key==='v'){e.preventDefault();apply(c=>pasteSelection(c,clipboard.current));return;}
    if(cmd&&key==='a'){e.preventDefault();apply(c=>({...c,nodes:c.nodes.map(n=>({...n,selected:true}))}),false);return;}
    if(e.key==='Escape'){setConnectionFocus(null);selectTool('select');return;}
    if(!cmd){const entry=tools.find(t=>t[1].toLowerCase()===key);if(entry){e.preventDefault();selectTool(entry[0]);}}
  }
  const update=useCallback((id,data)=>apply(c=>updateNodeData(c,id,data)),[apply]);
  const changeEdge=(id,data)=>apply(c=>({...c,edges:c.edges.map(e=>e.id===id?{...e,data:{...e.data,...data}}:e)}));
  const onNodesChange=useCallback(changes=>{
    if(readOnly)return;
    const removes=changes.getByType('remove').map(c=>c.id).filter(id=>latest.current.nodes.some(n=>n.id===id));
    apply(c=>{const kept=removes.length?deleteCanvasElements(c,removes):c;return {...kept,nodes:new NodeChangeset(changes.toArray().filter(x=>x.type!=='remove')).applyTo(kept.nodes)};},removes.length>0);
  },[apply,readOnly]);
  const onEdgesChange=useCallback(changes=>{
    if(readOnly)return;const removes=changes.getByType('remove').map(c=>c.id).filter(id=>latest.current.edges.some(e=>e.id===id));
    apply(c=>{const kept=removes.length?deleteCanvasElements(c,[],removes):c;return {...kept,edges:new EdgeChangeset(changes.toArray().filter(x=>x.type!=='remove')).applyTo(kept.edges)};},removes.length>0);
  },[apply,readOnly]);
  const layout=useCallback(()=>{
    if(readOnly)return;
    if(!latest.current.nodes.length){toast.info('Add a node before arranging the canvas.');return;}
    apply(autoLayout);
    requestAnimationFrame(()=>requestAnimationFrame(()=>flow.fitView({padding:0.2})));
    toast.success('Canvas arranged.');
  },[apply,flow,readOnly]);
  useEffect(()=>{
    if(!controllerRef)return;
    controllerRef.current={checkpoint,fit:()=>flow.fitView({padding:0.2}),icons:()=>setIconOpen(true),layout};
    return ()=>{controllerRef.current=null;};
  },[controllerRef,flow,layout,checkpoint]);
  const selectedNode=canvas.nodes.find(n=>n.selected),selectedEdge=canvas.edges.find(e=>e.selected);
  const empty=canvas.nodes.length===0;
  const drawing=!readOnly&&!['select','arrow','line'].includes(mode);
  return <div ref={host} onKeyDown={keyDown} tabIndex={readOnly?-1:0} aria-label="Diagram canvas" className="sketcher-editor-canvas relative size-full min-h-0 min-w-0 bg-background outline-none">
    <NodeContext.Provider value={{readOnly,update,nodes:canvas.nodes,checkpoint,connectionView,activeConnections,obstacles,setConnectionFocus:exportMode?undefined:setConnectionFocus}}>
      <ReactFlow nodes={displayNodes} edges={displayEdges} nodeTypes={editorNodeTypes} edgeTypes={editorEdgeTypes}
        defaultViewport={canvas.viewport} onInit={onReady} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onNodeDragStart={checkpoint}
        nodesDraggable={!readOnly&&mode==='select'} nodesConnectable={!readOnly} elementsSelectable={!readOnly} nodesFocusable={!readOnly} edgesFocusable={!readOnly}
        connectionLineType={ConnectionLineType.Bezier} connectionLineStyle={{stroke:'var(--chart-2)',strokeWidth:2.4}}
        onEdgeMouseEnter={(_,edge)=>{if(!exportMode)setConnectionFocus({edge:edge.id});}} onEdgeMouseLeave={()=>setConnectionFocus(null)}
        onConnect={c=>apply(old=>connectCanvas(old,c,mode==='line'?'line':'arrow'))}
        onNodeClick={(_,node)=>{if(readOnly||!['arrow','line'].includes(mode))return;if(!connectionStart)setConnectionStart(node.id);else{const source=latest.current.nodes.find(n=>n.id===connectionStart);const sh=source?.type==='dbTable'?'col-'+source.data.columns[0]?.id+'-r':'out';const th=node.type==='dbTable'?'col-'+node.data.columns[0]?.id+'-l':'in';apply(c=>connectCanvas(c,{source:connectionStart,target:node.id,sourceHandle:sh,targetHandle:th},mode));selectTool('select');}}}
        onPaneClick={e=>{setConnectionFocus(null);if(readOnly)return;if(drawing&&!drawStart.current)place(flow.screenToFlowPosition({x:e.clientX,y:e.clientY}));}}
        onMoveEnd={(_,v)=>{if(!readOnly)apply(c=>({...c,viewport:v}),false);}} 
        panOnDrag={readOnly?true:drawing?false:[1,2]} selectionOnDrag={!drawing&&!readOnly} selectionMode={SelectionMode.Partial}
        snapToGrid={snap} snapGrid={[16,16]} minZoom={0.1} maxZoom={3} zoomOnDoubleClick={false}
        deleteKeyCode={readOnly?null:['Backspace','Delete']} proOptions={{hideAttribution:true}} className={drawing?'cursor-crosshair':''}>
        <Background color="var(--border)" gap={16} size={1.1}/>
        {mini&&!exportMode&&<MiniMap pannable zoomable nodeColor="var(--chart-1)" maskColor="color-mix(in oklch,var(--background) 78%,transparent)" style={{background:'var(--card)'}}/>}
      </ReactFlow>
    </NodeContext.Provider>
    {drawing&&<div className="absolute inset-0 z-[3] cursor-crosshair touch-none" onPointerDown={e=>{if(e.button!==0)return;drawStart.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerUp={e=>{if(!drawStart.current)return;const p=drawStart.current;drawStart.current=null;place(flow.screenToFlowPosition(p),flow.screenToFlowPosition({x:e.clientX,y:e.clientY}));}} onPointerCancel={()=>{drawStart.current=null;}}/>}
    {empty&&!exportMode&&<div className="pointer-events-none absolute inset-0 grid place-items-center"><div className="text-center text-sm text-muted-foreground"><Shapes className="mx-auto mb-3 size-9 opacity-60"/>{readOnly?'No diagram yet':'Select a tool to start drawing'}</div></div>}
    {!readOnly&&!exportMode&&<><div className="absolute left-3 top-16 z-10 flex max-h-[calc(100%-120px)] flex-col gap-1 overflow-auto rounded-lg border bg-card p-1 shadow-sm">{tools.map(([value,shortcut,Icon,label])=><ToolButton key={value} icon={Icon} shortcut={shortcut} label={label} active={mode===value} onClick={()=>selectTool(value)}/>)}</div>
      <div className="absolute left-3 right-3 top-3 z-10 flex items-center gap-1 rounded-lg border bg-card p-1 shadow-sm"><Button size="sm" variant="outline" className="shrink-0 border-chart-2/40 text-chart-3 dark:text-chart-1" onClick={layout}><WandSparkles/> Auto layout</Button><div className="flex min-w-0 items-center gap-1 overflow-x-auto"><ToolButton icon={Undo2} label="Undo" onClick={()=>history(true)} disabled={!historyCounts[0]}/><ToolButton icon={Redo2} label="Redo" onClick={()=>history(false)} disabled={!historyCounts[1]}/><ToolButton icon={Copy} label="Duplicate selection" onClick={()=>apply(c=>pasteSelection(c,copySelection(c)))} disabled={!selectedNode}/><ToolButton icon={Group} label="Group selection" onClick={()=>apply(groupSelection)} disabled={!selectedNode}/><ToolButton icon={Trash2} label="Delete selection" onClick={()=>apply(c=>deleteCanvasElements(c,c.nodes.filter(n=>n.selected).map(n=>n.id),c.edges.filter(e=>e.selected).map(e=>e.id)))} disabled={!selectedNode&&!selectedEdge}/><Inspector node={selectedNode} edge={selectedEdge} onNode={update} onEdge={changeEdge}/></div></div>
      <IconPicker open={iconOpen} onOpenChange={setIconOpen} onChoose={i=>{setPicked({technology:i.id,label:i.label});tool.current='icon';setMode('icon');}}/>
      {connectionStart&&<span className="absolute bottom-16 left-1/2 -translate-x-1/2 rounded border bg-card px-3 py-2 text-xs">Select destination node</span>}
    </>}
    {!exportMode&&traces.length>0&&<div className="pointer-events-none absolute bottom-16 right-3 z-10 max-w-[calc(100%-24px)] rounded-lg border bg-card p-2.5 text-xs shadow-sm"><div className="mb-1 font-medium text-muted-foreground">{traces.length===1?'Connection':traces.length+' connections'}</div>{traces.slice(0,6).map(w=><div key={w.id} className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 py-0.5"><span className="size-2 shrink-0 rounded-full" style={{background:w.color}}/><span className="break-all font-medium">{w.sourceLabel}</span><span className="text-muted-foreground">→</span><span className="break-all font-medium">{w.targetLabel}</span>{w.cardinality&&<span className="rounded bg-muted px-1 text-muted-foreground">{w.cardinality}</span>}</div>)}{traces.length>6&&<p className="text-muted-foreground">+{traces.length-6} more</p>}</div>}
    {!exportMode&&<div className="absolute bottom-3 right-3 z-10 flex items-center gap-1 rounded-lg border bg-card p-1 shadow-sm">{!readOnly&&<ToolButton icon={Grid2X2} label="Snap to grid" active={snap} onClick={()=>setSnap(!snap)}/>}<ToolButton icon={Map} label="Toggle minimap" active={mini} onClick={()=>setMini(!mini)}/><ToolButton icon={Minus} label="Zoom out" onClick={()=>flow.zoomOut()}/><select aria-label="Canvas zoom" value={Math.round(viewport.zoom*100)} onChange={e=>flow.zoomTo(Number(e.target.value)/100)} className="w-[68px] rounded bg-card px-1 text-xs">{[25,50,75,100,125,150,200,Math.round(viewport.zoom*100)].filter((v,i,a)=>a.indexOf(v)===i).sort((a,b)=>a-b).map(v=><option key={v} value={v}>{v}%</option>)}</select><ToolButton icon={Plus} label="Zoom in" onClick={()=>flow.zoomIn()}/><ToolButton icon={Maximize} label="Fit view" onClick={()=>flow.fitView({padding:0.2})}/></div>}
  </div>;
}
