import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { getViewportForBounds } from '@xyflow/react';
import { toPng, toSvg } from 'html-to-image';
import { CanvasSurface } from '@/components/canvas/canvas-surface';
import { boundsOf, persistedCanvas } from '@/lib/canvas/model';

export function diagramBounds(nodes) {
  const lookup=new Map(nodes.map(n=>[n.id,n]));
  function position(n,seen=new Set()){if(!n.parentId||seen.has(n.id)||!lookup.has(n.parentId))return n.position;seen.add(n.id);const p=position(lookup.get(n.parentId),seen);return {x:p.x+n.position.x,y:p.y+n.position.y};}
  if(!nodes.length)return {x:0,y:0,width:640,height:400};
  const boxes=nodes.map(n=>({...position(n),...boundsOf(n)}));
  const x=Math.min(...boxes.map(n=>n.x)),y=Math.min(...boxes.map(n=>n.y));
  return {x,y,width:Math.max(...boxes.map(n=>n.x+n.width))-x,height:Math.max(...boxes.map(n=>n.y+n.height))-y};
}
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
export async function canvasToImage(canvas,format='png') {
  const bounds=diagramBounds(canvas.nodes);
  const scale=Math.min(1,2800/Math.max(bounds.width+100,bounds.height+100));
  const width=Math.max(320,Math.ceil((bounds.width+100)*scale)),height=Math.max(220,Math.ceil((bounds.height+100)*scale));
  const viewport=getViewportForBounds(bounds,width,height,0.001,3,0.1);
  const container=document.createElement('div');container.className='light sketcher-export';
  Object.assign(container.style,{position:'fixed',left:'-100000px',top:'0',width:width+'px',height:height+'px',pointerEvents:'none',background:'var(--background)'});
  document.body.append(container);const root=createRoot(container);
  try {
    flushSync(()=>root.render(createElement(CanvasSurface,{canvas:{...persistedCanvas(canvas),viewport},readOnly:true,exportMode:true,onChange:()=>{}})));
    await document.fonts.ready;await nextFrame();await nextFrame();await nextFrame();
    const target=container.querySelector('.react-flow');
    if(!target)throw new Error('Diagram renderer did not initialize.');
    // Render the complete offscreen flow, not the user's visible viewport.
    const options={width,height,pixelRatio:Math.min(2,4096/Math.max(width,height)),backgroundColor:getComputedStyle(container).getPropertyValue('--background').trim(),skipFonts:true,filter:n=>!(n instanceof Element&&n.classList.contains('react-flow__attribution'))};
    return {data:await (format==='svg'?toSvg(target,options):toPng(target,options)),width,height};
  }finally{root.unmount();container.remove();}
}
