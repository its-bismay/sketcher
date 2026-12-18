// Routes are derived from current geometry, not persisted, so moving a node reroutes its wires.
const point=(x,y)=>({x,y});
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const fmt=p=>p.x+' '+p.y;
const between=(a,b,t)=>point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);

function intersects(a,b,r){
  // Clip a line against the open interior of the rectangle (boundary travel is allowed).
  const left=r.x+.001,right=r.x+r.width-.001,top=r.y+.001,bottom=r.y+r.height-.001;
  let lo=0,hi=1;
  for(const [origin,delta,min,max] of [[a.x,b.x-a.x,left,right],[a.y,b.y-a.y,top,bottom]]){
    if(Math.abs(delta)<1e-8){if(origin<=min||origin>=max)return false;continue;}
    const x=(min-origin)/delta,y=(max-origin)/delta;
    lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));if(lo>=hi)return false;
  }
  return true;
}
const clear=(a,b,rects)=>!rects.some(r=>intersects(a,b,r));
const expand=(r,pad)=>({...r,x:r.x-pad,y:r.y-pad,width:r.width+2*pad,height:r.height+2*pad});
function cubicAt(a,b,c,d,t){const u=1-t;return point(u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y);}
function direct(a,b,rects){
  const gap=b.x-a.x;if(gap<36)return null;
  const bend=Math.min(gap*.48,Math.max(36,Math.abs(b.y-a.y)*.5+gap*.32));
  const c=point(a.x+bend,a.y),d=point(b.x-bend,b.y);
  let prev=a;
  for(let i=1;i<=32;i++){const p=cubicAt(a,c,d,b,i/32);if(!clear(prev,p,rects))return null;prev=p;}
  const middle=cubicAt(a,c,d,b,.5);
  return {path:'M '+fmt(a)+' C '+fmt(c)+' '+fmt(d)+' '+fmt(b),labelX:middle.x,labelY:middle.y,kind:'bezier'};
}
function simplify(points){
  const out=[];
  for(const p of points){if(out.length&&distance(out.at(-1),p)<.001)continue;
    if(out.length>1){const a=out.at(-2),b=out.at(-1);if((a.x===b.x&&b.x===p.x)||(a.y===b.y&&b.y===p.y)){out[out.length-1]=p;continue;}}
    out.push(p);
  }return out;
}
function roundedPath(points){
  const p=simplify(points);let path='M '+fmt(p[0]),total=0;
  for(let i=1;i<p.length;i++)total+=distance(p[i-1],p[i]);let remain=total/2,middle=p[0];
  for(let i=1;i<p.length;i++){const len=distance(p[i-1],p[i]);if(remain<=len){middle=between(p[i-1],p[i],len?remain/len:0);break;}remain-=len;}
  for(let i=1;i<p.length-1;i++){
    const before=p[i-1],corner=p[i],after=p[i+1],radius=Math.min(24,distance(before,corner)/2,distance(corner,after)/2);
    const enter=between(corner,before,radius/distance(corner,before)),exit=between(corner,after,radius/distance(corner,after));
    path+=' L '+fmt(enter)+' Q '+fmt(corner)+' '+fmt(exit);
  }
  path+=' L '+fmt(p.at(-1));
  return {path,labelX:middle.x,labelY:middle.y,kind:'detour',points:p};
}
// A bounded rectilinear visibility grid. Search only when a direct Bezier intersects a node.
function findPath(start,end,rects){
  const xs=[...new Set([start.x,end.x,...rects.flatMap(r=>[r.x,r.x+r.width])])].sort((a,b)=>a-b);
  const ys=[...new Set([start.y,end.y,...rects.flatMap(r=>[r.y,r.y+r.height])])].sort((a,b)=>a-b);
  const width=xs.length,startId=ys.indexOf(start.y)*width+xs.indexOf(start.x),endId=ys.indexOf(end.y)*width+xs.indexOf(end.x);
  const at=id=>point(xs[id%width],ys[Math.floor(id/width)]);
  const best=new Map([[startId,0]]),parents=new Map(),open=[{id:startId,g:0,f:distance(start,end)}];
  let visited=0;
  while(open.length&&visited++<12000){
    open.sort((a,b)=>b.f-a.f);const current=open.pop();
    if(current.g!==best.get(current.id))continue;
    if(current.id===endId){const path=[end];let id=endId;while(id!==startId){id=parents.get(id);path.push(at(id));}return path.reverse();}
    const x=current.id%width,y=Math.floor(current.id/width),a=at(current.id);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;if(nx<0||nx>=width||ny<0||ny>=ys.length)continue;
      const id=ny*width+nx,b=at(id);if(!clear(a,b,rects))continue;
      const parent=parents.get(current.id),prev=parent===undefined?null:at(parent);
      const turn=prev&&((prev.x===a.x)!==(a.x===b.x))?20:0;
      const g=current.g+distance(a,b)+turn;if(g>=(best.get(id)??Infinity))continue;
      best.set(id,g);parents.set(id,current.id);open.push({id,g,f:g+distance(b,end)});
    }
  }
  return null;
}
export function routeWire({sourceX,sourceY,targetX,targetY,source,target,obstacles=[],lane=0}){
  const a=point(sourceX,sourceY),b=point(targetX,targetY);
  const unrelated=obstacles.filter(r=>r.id!==source&&r.id!==target);
  const simple=direct(a,b,unrelated.map(r=>expand(r,8)));if(simple)return simple;
  const gap=26+lane*8,start=point(a.x+gap,a.y),end=point(b.x-gap,b.y);
  // Extra clearance prevents rounded-corner smoothing from clipping cards.
  const all=obstacles.filter(r=>r.width>0&&r.height>0);
  const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
  const nearby=all.sort((r,s)=>Math.abs(r.x+r.width/2-cx)+Math.abs(r.y+r.height/2-cy)-Math.abs(s.x+s.width/2-cx)-Math.abs(s.y+s.height/2-cy)).slice(0,40);
  const rects=nearby.map(r=>expand(r,16+lane*3));
  const middle=findPath(start,end,rects);
  if(middle){
    const result=roundedPath([a,...middle,b]);
    return result;
  }
  // Impossible geometry (overlapping cards) or an oversized scene: keep the wire visible
  // and traceable instead of removing it. Auto-layout restores room for routing.
  const c=point(a.x+Math.max(50,Math.abs(b.x-a.x)*.45),a.y),d=point(b.x-Math.max(50,Math.abs(b.x-a.x)*.45),b.y);
  const m=cubicAt(a,c,d,b,.5);
  return {path:'M '+fmt(a)+' C '+fmt(c)+' '+fmt(d)+' '+fmt(b),labelX:m.x,labelY:m.y,kind:'fallback'};
}
