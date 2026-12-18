import {boundsOf} from './model.js';
// Existing Sketcher theme tokens, no extra colors. Each destination key gets a matching wire/socket.
const colors=[
  'var(--chart-2)',
  'color-mix(in oklch,var(--chart-1) 58%,var(--foreground))',
  'color-mix(in oklch,var(--chart-4) 66%,var(--foreground))',
  'var(--muted-foreground)',
  'var(--foreground)',
];
const socketKey=(node,handle)=>node+'|'+handle;
export function nodeObstacles(nodes){
  const byId=new Map(nodes.map(n=>[n.id,n]));
  return nodes.filter(n=>n.type!=='groupNode').map(n=>{
    const p=byId.get(n.parentId)?.position;
    return {id:n.id,x:n.position.x+(p?.x||0),y:n.position.y+(p?.y||0),...boundsOf(n)};
  });
}
export function connectionIndex(nodes,edges){
  const byId=new Map(nodes.map(n=>[n.id,n])),byEdge=new Map(),sockets=new Map();
  const targets=[...new Set(edges.filter(e=>e.type==='dbRelation').map(e=>socketKey(e.target,e.targetHandle)))].sort();
  const targetColors=new Map(targets.map((key,i)=>[key,colors[i%colors.length]]));
  const lanes=new Map();
  function label(id,handle){
    const n=byId.get(id);if(!n)return id;
    const col=n.type==='dbTable'&&n.data.columns.find(c=>handle==='col-'+c.id+'-l'||handle==='col-'+c.id+'-r');
    return (n.data.name||n.data.label||n.type)+(col?'.'+col.name:'');
  }
  for(const e of edges){
    const key=socketKey(e.target,e.targetHandle),color=e.type==='dbRelation'?targetColors.get(key):'var(--muted-foreground)';
    const lane=lanes.get(key)||0;lanes.set(key,lane+1);
    const info={id:e.id,source:e.source,target:e.target,sourceHandle:e.sourceHandle,targetHandle:e.targetHandle,sourceLabel:label(e.source,e.sourceHandle),targetLabel:label(e.target,e.targetHandle),color,lane:lane%4,cardinality:e.type==='dbRelation'?(e.data?.cardinality||'N:1'):null,label:e.data?.label||''};
    byEdge.set(e.id,info);
    for(const k of [socketKey(e.source,e.sourceHandle),key]){const list=sockets.get(k)||[];list.push(info);sockets.set(k,list);}
  }
  return {byEdge,sockets};
}
export function socketConnections(index,node,handle){return index?.sockets.get(socketKey(node,handle))||[];}
export function focusedEdges(index,edges,focus){
  if(focus?.edge)return index.byEdge.has(focus.edge)?[index.byEdge.get(focus.edge)]:[];
  if(focus?.node&&focus.handles)return [...new Map(focus.handles.flatMap(h=>socketConnections(index,focus.node,h)).map(e=>[e.id,e])).values()];
  return edges.filter(e=>e.selected).map(e=>index.byEdge.get(e.id)).filter(Boolean);
}
