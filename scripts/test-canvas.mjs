import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsPDF } from 'jspdf';
import { documentToPdf } from '../src/lib/export/documentToPdf.js';
import { makeNode, connectCanvas, updateNodeData, deleteCanvasElements, copySelection, pasteSelection, persistedCanvas, groupSelection } from '../src/lib/canvas/model.js';
import { canvasSchema } from '../src/lib/canvas/schema.js';
import { autoLayout } from '../src/lib/canvas/autoLayout.js';

const start=()=>({nodes:[],edges:[],viewport:{x:0,y:0,zoom:1}});
function relation(){
  const a=makeNode('table',{x:0,y:0}),b=makeNode('table',{x:400,y:0});
  let canvas={...start(),nodes:[a,b]};
  canvas=connectCanvas(canvas,{source:a.id,target:b.id,sourceHandle:'col-'+a.data.columns[1].id+'-r',targetHandle:'col-'+b.data.columns[0].id+'-l'});
  return {canvas,a,b};
}
test('FK connection creates exactly one stable relation and removes it when target column disappears',()=>{
  const {canvas,a,b}=relation();
  assert.equal(canvas.edges.length,1);
  assert.equal(canvas.nodes[0].data.columns[1].ref.tableId,b.id);
  const changed=updateNodeData(canvas,b.id,{columns:[]});
  assert.equal(changed.edges.length,0);
  assert.equal(changed.nodes[0].data.columns[1].fk,false);
});
test('deleting a relation clears the FK and deleting a table clears dependent refs',()=>{
  const {canvas,a,b}=relation();
  assert.equal(deleteCanvasElements(canvas,[],[canvas.edges[0].id]).nodes[0].data.columns[1].ref,undefined);
  const deleted=deleteCanvasElements(canvas,[b.id]);
  assert.equal(deleted.edges.length,0);assert.equal(deleted.nodes[0].id,a.id);assert.equal(deleted.nodes[0].data.columns[1].ref,undefined);
});
test('copy and paste remap FK refs and preserve graph isolation',()=>{
  const {canvas}=relation();
  const selected={...canvas,nodes:canvas.nodes.map(n=>({...n,selected:true}))};
  const pasted=pasteSelection(canvas,copySelection(selected));
  assert.equal(pasted.nodes.length,4);assert.equal(pasted.edges.length,2);
  const newNodes=pasted.nodes.slice(2);assert.equal(newNodes[0].data.columns[1].ref.tableId,newNodes[1].id);
  assert.equal(new Set(pasted.nodes.map(n=>n.id)).size,4);
});
test('grouping adds a parent frame with relative offsets and deletion removes descendants',()=>{
  const {canvas}=relation();
  const grouped=groupSelection({...canvas,nodes:canvas.nodes.map(n=>({...n,selected:true}))});
  const frame=grouped.nodes[0];assert.equal(frame.type,'groupNode');
  assert.equal(grouped.nodes[1].parentId,frame.id);
  assert.equal(deleteCanvasElements(grouped,[frame.id]).nodes.length,0);
});
test('Dagre lays connected tables out without overlap',()=>{
  const {canvas}=relation();const out=autoLayout(canvas);
  assert.ok(out.nodes[1].position.x>out.nodes[0].position.x+300);
  assert.equal(out.edges.length,1);
});
test('persistence strips interactive state, schema strips arbitrary styles and rejects duplicate IDs',()=>{
  const {canvas}=relation();canvas.nodes[0].selected=true;canvas.nodes[0].style={backgroundImage:'url(https://example.test)',width:328};
  const clean=canvasSchema.parse(persistedCanvas(canvas));assert.equal(clean.nodes[0].selected,undefined);assert.equal(clean.nodes[0].style.backgroundImage,undefined);
  assert.equal(canvasSchema.safeParse({...canvas,nodes:[canvas.nodes[0],canvas.nodes[0]]}).success,false);
});

test('PDF export contains native text and paginates a long document',()=>{
  const pdf=new jsPDF();
  documentToPdf(pdf,[{type:'heading',props:{level:1},content:[{text:'Architecture overview'}]},...Array.from({length:120},(_,i)=>({type:'paragraph',content:[{text:'Test paragraph '+i}]}))]);
  assert.ok(pdf.getNumberOfPages()>1);
  const raw=pdf.output();
  assert.match(raw,/Architecture overview/);
  assert.match(raw,/Test paragraph 119/);
});
