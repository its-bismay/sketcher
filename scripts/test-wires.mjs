import test from 'node:test';
import assert from 'node:assert/strict';
import { routeWire } from '../src/lib/canvas/wire-routing.js';
import { connectionIndex,focusedEdges,socketConnections,nodeObstacles } from '../src/lib/canvas/connections.js';
import { makeNode,makeColumn,connectCanvas,boundsOf } from '../src/lib/canvas/model.js';
import { autoLayout } from '../src/lib/canvas/autoLayout.js';

test('unobstructed left-to-right wires use a single smooth cubic curve',()=>{
  const r=routeWire({sourceX:400,sourceY:100,targetX:650,targetY:240,source:'a',target:'b'});
  assert.equal(r.kind,'bezier');assert.match(r.path,/^M 400 100 C /);assert.match(r.path,/650 240$/);
  const [, , , ,leadX,,tailX]=r.path.split(' ');
  assert.notEqual(Number(leadX)-400,650-Number(tailX),'socket tangents are independent');
});
test('wire routes around an unrelated table instead of disappearing behind it',()=>{
  const block={id:'block',x:480,y:0,width:400,height:300};
  const r=routeWire({sourceX:400,sourceY:140,targetX:980,targetY:180,source:'a',target:'b',obstacles:[
    {id:'a',x:0,y:0,width:400,height:230},block,{id:'b',x:980,y:0,width:400,height:250}
  ]});
  assert.equal(r.kind,'detour');assert.match(r.path,/ C /);assert.doesNotMatch(r.path,/ [LQ] /);
  assert.ok(r.points.slice(1).some((p,i)=>p.x!==r.points[i].x&&p.y!==r.points[i].y),'detours use diagonal travel');
  assert.ok(r.points.some(p=>p.y<block.y||p.y>block.y+block.height));
  const coords=r.path.split(/(?:M|C) /).filter(Boolean).map(s=>s.trim().split(/\s+/).map(Number));
  let [x,y]=coords[0];
  for(const [ax,ay,bx,by,cx,cy] of coords.slice(1)){
    for(let i=0;i<=100;i++){
      const t=i/100,u=1-t;
      const px=u**3*x+3*u*u*t*ax+3*u*t*t*bx+t**3*cx;
      const py=u**3*y+3*u*u*t*ay+3*u*t*t*by+t**3*cy;
      assert.ok(!(px>block.x&&px<block.x+block.width&&py>block.y&&py<block.y+block.height),'visible curve must not cross the card');
    }
    x=cx;y=cy;
  }
});
test('reverse-directed and self-table connections route outside their endpoints',()=>{
  const a={id:'a',x:600,y:0,width:400,height:200},b={id:'b',x:0,y:20,width:400,height:200};
  const reverse=routeWire({sourceX:1000,sourceY:80,targetX:0,targetY:100,source:'a',target:'b',obstacles:[a,b]});
  assert.equal(reverse.kind,'detour');assert.ok(reverse.points.some(p=>p.y<0||p.y>220));
  const self=routeWire({sourceX:1000,sourceY:100,targetX:600,targetY:150,source:'a',target:'a',obstacles:[a]});
  assert.equal(self.kind,'detour');assert.ok(self.points.some(p=>p.y<0||p.y>200));
});
test('wire colors and focus resolve to their actual named column endpoints',()=>{
  const a=makeNode('table',{x:0,y:0}),b=makeNode('table',{x:600,y:0}),c=makeNode('table',{x:600,y:400});
  a.data.name='orders';b.data.name='users';c.data.name='products';a.data.columns=[makeColumn('id','uuid',{pk:true}),makeColumn('user_id','uuid'),makeColumn('product_id','uuid')];
  let canvas={nodes:[a,b,c],edges:[],viewport:{x:0,y:0,zoom:1}};
  for(const [i,t] of [[1,b],[2,c]])canvas=connectCanvas(canvas,{source:a.id,target:t.id,sourceHandle:'col-'+a.data.columns[i].id+'-r',targetHandle:'col-'+t.data.columns[0].id+'-l'});
  const index=connectionIndex(canvas.nodes,canvas.edges);
  const user=socketConnections(index,a.id,'col-'+a.data.columns[1].id+'-r')[0];
  const product=socketConnections(index,a.id,'col-'+a.data.columns[2].id+'-r')[0];
  assert.equal(user.sourceLabel,'orders.user_id');assert.equal(user.targetLabel,'users.id');
  assert.equal(product.targetLabel,'products.id');assert.notEqual(user.color,product.color);
  assert.equal(socketConnections(index,b.id,'col-'+b.data.columns[0].id+'-l')[0].color,user.color);
  assert.deepEqual(focusedEdges(index,canvas.edges,{edge:user.id}).map(e=>e.id),[user.id]);
  assert.deepEqual(focusedEdges(index,canvas.edges,{node:a.id,handles:[user.sourceHandle]}).map(e=>e.id),[user.id]);
});
test('layout accounts for FK controls and keeps oversized tables apart',()=>{
  const a=makeNode('table',{x:0,y:0}),b=makeNode('table',{x:0,y:0});
  a.data.columns=Array.from({length:10},(_,i)=>makeColumn('col'+i,'uuid',{fk:true}));
  assert.equal(boundsOf(a).width,400);assert.ok(boundsOf(a).height>700);
  const out=autoLayout({nodes:[a,b],edges:[],viewport:{x:0,y:0,zoom:1}});
  const [ra,rb]=nodeObstacles(out.nodes);
  assert.ok(ra.x+ra.width<=rb.x||rb.x+rb.width<=ra.x||ra.y+ra.height<=rb.y||rb.y+rb.height<=ra.y);
});
