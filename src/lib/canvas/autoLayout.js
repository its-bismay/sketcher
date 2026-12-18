import dagre from '@dagrejs/dagre';
import { boundsOf } from './model.js';
export function autoLayout(canvas,direction='LR') {
  const g=new dagre.graphlib.Graph().setDefaultEdgeLabel(()=>({}));
  g.setGraph({rankdir:direction==='TB'?'TB':'LR',nodesep:120,ranksep:250,marginx:60,marginy:60});
  const root=canvas.nodes.filter(n=>!n.parentId);
  const ids=new Set(root.map(n=>n.id));
  root.forEach(n=>g.setNode(n.id,boundsOf(n)));
  canvas.edges.forEach(e=>{if(ids.has(e.source)&&ids.has(e.target))g.setEdge(e.source,e.target);});
  dagre.layout(g);
  const placed=root.map(n=>{const {x,y}=g.node(n.id),{width,height}=boundsOf(n);return {id:n.id,x:x-width/2,y:y-height/2,width,height};});
  // Dagre's ranks are useful for hierarchy. Reuse some of their spare space to
  // retain the natural position of individual cards instead of snapping every
  // card to a rigid common axis. A bounded move cannot close the routing gap.
  const horizontal=direction!=='TB';
  const overlaps=(a,b)=>a.x<b.x+b.width+40&&a.x+a.width+40>b.x&&a.y<b.y+b.height+40&&a.y+a.height+40>b.y;
  for(const box of placed){
    const original=root.find(n=>n.id===box.id),axis=horizontal?'x':'y';
    const delta=Math.max(-54,Math.min(54,original.position[axis]-box[axis]));
    const candidate={...box,[axis]:box[axis]+delta};
    if(!placed.some(other=>other.id!==box.id&&overlaps(candidate,other)))box[axis]=candidate[axis];
  }
  const positions=new Map(placed.map(({id,x,y})=>[id,{x,y}]));
  return {...canvas,nodes:canvas.nodes.map(n=>ids.has(n.id)?{...n,position:positions.get(n.id)}:n)};
}
