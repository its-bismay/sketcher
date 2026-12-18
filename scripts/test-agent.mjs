import test from 'node:test';
import assert from 'node:assert/strict';
import { createAgentTools } from '../src/lib/ai/agent-tools.js';
import { parseMarkdown } from '../src/lib/ai/document.js';
import { makeNode,connectCanvas,updateNodeData } from '../src/lib/canvas/model.js';
const empty={nodes:[],edges:[],viewport:{x:0,y:0,zoom:1}};
function harness(){
  let state={canvas:structuredClone(empty),document:[]};
  const tools=createAgentTools({initialCanvas:state.canvas,initialDocument:state.document,parseMarkdown,commit:async changes=>{await new Promise(r=>setTimeout(r,2));state={...state,...changes};}});
  return {tools,read:()=>state};
}
const pk={name:'id',type:'uuid',pk:true};
test('parallel agent table creation, FK, icon, generic link, layout and editable document',async()=>{
  const {tools:t,read}=harness();
  const results=await Promise.all([t.create_table.execute({name:'students',columns:[pk]}),t.create_table.execute({name:'marks',columns:[pk,{name:'student_id',type:'uuid'}]}),t.add_icon.execute({iconId:'postgres'})]);
  assert.ok(results.every(r=>r.ok));assert.equal(read().canvas.nodes.length,3);
  assert.ok((await t.create_relation.execute({fromTable:'marks',fromColumn:'student_id',toTable:'students',toColumn:'id'})).ok);
  assert.ok((await t.connect_nodes.execute({source:'PostgreSQL',target:'students',label:'stores'})).ok);
  assert.ok((await t.auto_layout.execute({direction:'LR'})).ok);
  assert.ok((await t.write_document.execute({markdown:'# Design\n\n**Students** have marks.',mode:'replace'})).ok);
  assert.equal(read().canvas.edges.length,2);assert.equal(read().document[0].type,'heading');
  assert.ok((await t.update_table.execute({table:'marks',add:[{name:'score',type:'int'}]})).ok);
  assert.equal(read().canvas.nodes.find(n=>n.data.name==='marks').data.columns.length,3);
  assert.ok((await t.delete_elements.execute({nodes:['students']})).ok);assert.equal(read().canvas.edges.length,0);
});
test('invalid references, duplicate names, mismatched FK and unknown icons do not mutate graph',async()=>{
  const {tools:t,read}=harness();
  assert.ok((await t.create_table.execute({name:'a',columns:[pk]})).ok);
  assert.ok((await t.create_table.execute({name:'b',columns:[pk,{name:'a_id',type:'text'}]})).ok);
  const prev=JSON.stringify(read());
  for(const r of [await t.create_table.execute({name:'A',columns:[pk]}),await t.create_relation.execute({fromTable:'b',fromColumn:'a_id',toTable:'a',toColumn:'id'}),await t.add_icon.execute({iconId:'unknown'}),await t.delete_elements.execute({nodes:['absent']})])assert.equal(r.ok,false);
  assert.equal(JSON.stringify(read()),prev);
});
test('dragging PK to non-key sets FK on non-key, reverse drag and reciprocal ref produce one edge',()=>{
  const a=makeNode('table',{x:0,y:0}),b=makeNode('table',{x:400,y:0}),pk=a.data.columns[0],fk=b.data.columns[1];
  let c=connectCanvas({...empty,nodes:[a,b]},{source:a.id,target:b.id,sourceHandle:'col-'+pk.id+'-r',targetHandle:'col-'+fk.id+'-l'});
  assert.equal(c.nodes[0].data.columns[0].fk,false);
  assert.equal(c.nodes[1].data.columns[1].ref.tableId,a.id);assert.equal(c.nodes[1].data.columns[1].type,'uuid');
  c=connectCanvas(c,{source:b.id,target:a.id,sourceHandle:'col-'+fk.id+'-r',targetHandle:'col-'+pk.id+'-l'});
  assert.equal(c.edges.length,1);
  c=updateNodeData(c,a.id,{columns:a.data.columns.map(x=>x.id===pk.id?{...x,fk:true,ref:{tableId:b.id,columnId:fk.id}}:x)});
  assert.equal(c.edges.length,1);assert.equal(c.nodes[0].data.columns[0].fk,false);
});
test('agent commits are serialized and a failed write does not update tool state',async()=>{
  let writes=0;const tools=createAgentTools({initialCanvas:empty,initialDocument:[],parseMarkdown,commit:async()=>{writes++;throw new Error('Concurrent edit');}});
  assert.equal((await tools.create_table.execute({name:'not_saved',columns:[pk]})).ok,false);assert.equal(writes,1);
  assert.equal((await tools.read_canvas.execute({})).nodes.length,0);
});
