// Derive wires from live geometry. Nothing about a route is persisted.
const point=(x,y)=>({x,y});
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const fmt=p=>p.x+' '+p.y;
const between=(a,b,t)=>point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
const expand=(r,pad)=>({...r,x:r.x-pad,y:r.y-pad,width:r.width+2*pad,height:r.height+2*pad});
function intersects(a,b,r){
  // Boundary travel is allowed; only the open interior obstructs a wire.
  let lo=0,hi=1;
  for(const [origin,delta,min,max] of [[a.x,b.x-a.x,r.x+.001,r.x+r.width-.001],[a.y,b.y-a.y,r.y+.001,r.y+r.height-.001]]){
    if(Math.abs(delta)<1e-8){if(origin<=min||origin>=max)return false;continue;}
    const x=(min-origin)/delta,y=(max-origin)/delta;
    lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));if(lo>=hi)return false;
  }
  return true;
}
const clear=(a,b,rects)=>!rects.some(r=>intersects(a,b,r));
function cubicAt(a,b,c,d,t){const u=1-t;return point(u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y);}
function safe(curves,rects){
  return curves.every(curve=>{let prev=curve[0];for(let i=1;i<=32;i++){const p=cubicAt(...curve,i/32);if(!clear(prev,p,rects))return false;prev=p;}return true;});
}
function result(curves,kind,points){
  const lengths=curves.map(([a,b,c,d])=>distance(a,b)+distance(b,c)+distance(c,d));
  let remaining=lengths.reduce((a,b)=>a+b,0)/2,index=0;
  while(index<curves.length-1&&remaining>lengths[index])remaining-=lengths[index++];
  const middle=cubicAt(...curves[index],lengths[index]?remaining/lengths[index]:0);
  return {path:'M '+fmt(curves[0][0])+curves.map(([,b,c,d])=>' C '+fmt(b)+' '+fmt(c)+' '+fmt(d)).join(''),labelX:middle.x,labelY:middle.y,kind,points};
}
function direct(a,b,rects,lane){
  const gap=b.x-a.x;if(gap<=8)return null;
  const dy=Math.abs(b.y-a.y);
  // Independent socket tangents, tuned to the rise and available horizontal space.
  for(const bias of [0,-.13,.13]){
    const x=Math.min(gap*.85,Math.max(gap*.16,gap*(.38+bias)+dy*.16+lane*5));
    const y=Math.min(gap*.75,Math.max(gap*.14,gap*(.24-bias)+dy*.09+lane*3));
    const curves=[[a,point(a.x+x,a.y),point(b.x-y,b.y),b]];
    if(safe(curves,rects))return result(curves,'bezier');
  }
  return null;
}
// Visibility graph: any mutually visible corners can connect diagonally, not just along a grid.
function findPath(start,end,rects){
  const vertices=[start,end,...rects.flatMap(r=>[point(r.x,r.y),point(r.x+r.width,r.y),point(r.x,r.y+r.height),point(r.x+r.width,r.y+r.height)])];
  const costs=new Map([[0,0]]),parents=new Map(),open=new Set([0]),visited=new Set();
  while(open.size){
    let current=-1,score=Infinity;
    for(const i of open){const s=costs.get(i)+distance(vertices[i],end);if(s<score){score=s;current=i;}}
    if(current===1){const path=[end];while(current!==0){current=parents.get(current);path.push(vertices[current]);}return path.reverse();}
    open.delete(current);visited.add(current);
    for(let i=1;i<vertices.length;i++){
      if(visited.has(i)||!clear(vertices[current],vertices[i],rects))continue;
      const next=costs.get(current)+distance(vertices[current],vertices[i])+8;
      if(next>=(costs.get(i)??Infinity))continue;
      costs.set(i,next);parents.set(i,current);open.add(i);
    }
  }
  return null;
}
function spline(points,strength){
  const p=points.filter((q,i)=>i===0||distance(points[i-1],q)>.001);
  const tangent=p.map((q,i)=>{
    if(i===0||i===p.length-1)return point(1,0);
    const before=p[i-1],after=p[i+1],a=distance(before,q),b=distance(q,after);
    const x=(q.x-before.x)/a+(after.x-q.x)/b,y=(q.y-before.y)/a+(after.y-q.y)/b;
    const magnitude=Math.hypot(x,y)||1;
    return point(x/magnitude,y/magnitude);
  });
  return p.slice(1).map((b,i)=>{
    const a=p[i],len=distance(a,b);
    const lead=Math.min(len*strength,i?distance(p[i-1],a)*strength:len*strength);
    const tail=Math.min(len*strength,i+2<p.length?distance(b,p[i+2])*strength:len*strength);
    return [a,point(a.x+tangent[i].x*lead,a.y+tangent[i].y*lead),point(b.x-tangent[i+1].x*tail,b.y-tangent[i+1].y*tail),b];
  });
}
function line(a,b){return [a,between(a,b,1/3),between(a,b,2/3),b];}
function smooth(points,strength){
  const p=points.filter((q,i)=>i===0||distance(points[i-1],q)>.001);
  const curves=[];let cursor=p[0];
  for(let i=1;i<p.length-1;i++){
    const prev=p[i-1],corner=p[i],next=p[i+1];
    const radius=Math.min(96,distance(prev,corner)*strength,distance(corner,next)*strength);
    const enter=between(corner,prev,radius/distance(corner,prev)),exit=between(corner,next,radius/distance(corner,next));
    if(distance(cursor,enter)>.001)curves.push(line(cursor,enter));
    curves.push([enter,between(enter,corner,.72),between(exit,corner,.72),exit]);
    cursor=exit;
  }
  curves.push(line(cursor,p.at(-1)));return curves;
}
export function routeWire({sourceX,sourceY,targetX,targetY,source,target,obstacles=[],lane=0}){
  const a=point(sourceX,sourceY),b=point(targetX,targetY);
  const all=obstacles.filter(r=>r.width>0&&r.height>0);
  const unrelated=all.filter(r=>r.id!==source&&r.id!==target);
  const simple=direct(a,b,unrelated.map(r=>expand(r,6)),lane);if(simple)return simple;
  const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
  const nearby=[...all].sort((r,s)=>distance(point(r.x+r.width/2,r.y+r.height/2),point(cx,cy))-distance(point(s.x+s.width/2,s.y+s.height/2),point(cx,cy))).slice(0,40);
  const gap=34+lane*7,start=point(a.x+gap,a.y),end=point(b.x-gap,b.y);
  const padded=nearby.map(r=>expand(r,22+lane*4));
  const middle=findPath(start,end,padded);
  if(middle){
    const points=[a,...middle,b];
    for(const strength of [.42,.3,.18]){
      const curves=spline(points,strength);
      if(safe(curves,all))return result(curves,'detour',points);
    }
    for(const strength of [.48,.3,.16,.06]){
      const curves=smooth(points,strength);
      if(safe(curves,all))return result(curves,'detour',points);
    }
  }
  // Overlapping cards can make a clear route impossible. Preserve the connection.
  const dx=Math.abs(b.x-a.x),dy=Math.abs(b.y-a.y);
  return result([[a,point(a.x+Math.max(52,dx*.42+dy*.18),a.y),point(b.x-Math.max(40,dx*.32+dy*.1),b.y),b]],'fallback');
}
