import dagre from '@dagrejs/dagre';
import { boundsOf } from './model.js';
export function autoLayout(canvas,direction='LR') {
  const g=new dagre.graphlib.Graph().setDefaultEdgeLabel(()=>({}));
  g.setGraph({rankdir:direction==='TB'?'TB':'LR',nodesep:58,ranksep:100,marginx:40,marginy:40});
  const root=canvas.nodes.filter(n=>!n.parentId);
  const ids=new Set(root.map(n=>n.id));
  root.forEach(n=>g.setNode(n.id,boundsOf(n)));
  canvas.edges.forEach(e=>{if(ids.has(e.source)&&ids.has(e.target))g.setEdge(e.source,e.target);});
  dagre.layout(g);
  return {...canvas,nodes:canvas.nodes.map(n=>{if(!ids.has(n.id))return n;const {x,y}=g.node(n.id),{width,height}=boundsOf(n);return {...n,position:{x:x-width/2,y:y-height/2}};})};
}
