/** Persistable canvas primitives. FK references are the single source of truth for relation edges. */
export const columnTypes = ['text','int','bigint','float','decimal','boolean','date','timestamp','uuid','json','enum','custom'];
export const palette = ['card','muted','chart-1','chart-2','chart-3','chart-4','chart-5'];
export function makeColumn(name='column', type='text', extra={}) {
  return {id:crypto.randomUUID(),name,type,pk:false,fk:false,notNull:false,unique:false,...extra};
}
export function makeNode(tool, position, options={}) {
  const id=crypto.randomUUID();
  const base={id,position};
  if(tool==='table') return {...base,type:'dbTable',data:{name:'new_table',columns:[makeColumn('id','uuid',{pk:true,notNull:true}),makeColumn('name')],color:'chart-1'}};
  if(tool==='icon') return {...base,type:'iconNode',data:{technology:options.technology,label:options.label||'Service',color:'chart-1'},style:{width:144,height:106}};
  if(tool==='frame') return {...base,type:'groupNode',data:{label:'Group',color:'muted'},style:{width:300,height:210},zIndex:0};
  const kind=tool==='text'?'textNode':tool==='note'?'stickyNode':'shapeNode';
  return {...base,type:kind,data:{label:tool==='text'?'Text':tool==='note'?'Note':tool==='diamond'?'Decision':'Process',shape:tool,color:tool==='note'?'chart-1':'card'},style:{width:tool==='text'?150:180,height:tool==='text'?52:tool==='note'?120:92}};
}
const handle = (column, side) => 'col-'+column+'-'+side;
export const relationId=(table,column)=>'rel-'+table+'-'+column;

export function reconcileRelations(canvas) {
  const byId=new Map(canvas.nodes.map(n=>[n.id,n]));
  const previous=new Map(canvas.edges.map(e=>[e.id,e]));
  const relations=[];
  const nodes=canvas.nodes.map(node=>{
    if(node.type!=='dbTable') return node;
    let changed=false;
    const columns=node.data.columns.map(col=>{
      if(!col.ref) return col;
      const target=byId.get(col.ref.tableId);
      const targetColumn=target?.type==='dbTable'&&target.data.columns.find(c=>c.id===col.ref.columnId);
      const reciprocal=targetColumn?.ref?.tableId===node.id&&targetColumn.ref.columnId===col.id;
      // Only one edge for the same two columns. Prefer the non-key FK over a key.
      const discardReverse=reciprocal&&((!!col.pk||!!col.unique)!==(!!targetColumn.pk||!!targetColumn.unique)?(!!col.pk||!!col.unique):relationId(node.id,col.id)>relationId(target.id,targetColumn.id));
      if(!targetColumn || (node.id===target.id&&col.id===targetColumn.id)||discardReverse) {
        changed=true; const clean={...col,fk:false};delete clean.ref;return clean;
      }
      const id=relationId(node.id,col.id);
      const old=previous.get(id);
      relations.push({...old,id,type:'dbRelation',source:node.id,target:target.id,sourceHandle:handle(col.id,'r'),targetHandle:handle(targetColumn.id,'l'),animated:false,data:{cardinality:col.unique||col.pk?'1:1':'N:1',...old?.data}});
      return col.fk?col:{...col,fk:true};
    });
    return changed||columns.some((c,i)=>c!==node.data.columns[i])?{...node,data:{...node.data,columns}}:node;
  });
  const valid=canvas.edges.filter(e=>{if(e.type==='dbRelation'||!byId.has(e.source)||!byId.has(e.target))return false;const source=byId.get(e.source),target=byId.get(e.target);return (source.type!=='dbTable'||source.data.columns.some(c=>handle(c.id,'r')===e.sourceHandle))&&(target.type!=='dbTable'||target.data.columns.some(c=>handle(c.id,'l')===e.targetHandle));});
  return {...canvas,nodes,edges:[...valid,...relations]};
}
export function updateNodeData(canvas,id,changes) {
  return reconcileRelations({...canvas,nodes:canvas.nodes.map(n=>n.id===id?{...n,data:{...n.data,...changes}}:n)});
}
export function connectCanvas(canvas, connection, style='arrow') {
  if(!connection.source||!connection.target||connection.source===connection.target&&connection.sourceHandle===connection.targetHandle) return canvas;
  const source=canvas.nodes.find(n=>n.id===connection.source),target=canvas.nodes.find(n=>n.id===connection.target);
  if(!source||!target) return canvas;
  const a=source.type==='dbTable'&&source.data.columns.find(c=>handle(c.id,'r')===connection.sourceHandle);
  const b=target.type==='dbTable'&&target.data.columns.find(c=>handle(c.id,'l')===connection.targetHandle);
  if(a&&b) {
    if(source.id===target.id&&a.id===b.id)return canvas;
    if(a.ref?.tableId===target.id&&a.ref.columnId===b.id||b.ref?.tableId===source.id&&b.ref.columnId===a.id)return canvas;
    const reverse=(a.pk||a.unique)&&!(b.pk||b.unique);
    const fkTable=reverse?target:source,fk=reverse?b:a,refTable=reverse?source:target,ref=reverse?a:b;
    return updateNodeData(canvas,fkTable.id,{columns:fkTable.data.columns.map(c=>c.id===fk.id?{...c,type:ref.type,fk:true,ref:{tableId:refTable.id,columnId:ref.id}}:c)});
  }
  const edge={...connection,id:crypto.randomUUID(),type:'sketchEdge',data:{arrow:style!=='line',dashed:false,label:''},animated:false};
  return {...canvas,edges:[...canvas.edges,edge]};
}
export function deleteCanvasElements(canvas,nodeIds=[],edgeIds=[]) {
  const deleted=new Set(nodeIds),removedEdges=new Set(edgeIds);
  // Deleting frames removes their contained nodes, as explicit selection deletion.
  let changed=true;while(changed){changed=false;for(const n of canvas.nodes)if(n.parentId&&deleted.has(n.parentId)&&!deleted.has(n.id)){deleted.add(n.id);changed=true;}}
  const nodes=canvas.nodes.filter(n=>!deleted.has(n.id)).map(n=>n.type==='dbTable'?{...n,data:{...n.data,columns:n.data.columns.map(c=>{
    if(!removedEdges.has(relationId(n.id,c.id)))return c;const clean={...c,fk:false};delete clean.ref;return clean;
  })}}:n);
  return reconcileRelations({...canvas,nodes,edges:canvas.edges.filter(e=>!removedEdges.has(e.id))});
}
export function persistedCanvas(canvas) {
  return {...canvas,nodes:canvas.nodes.map(({selected,dragging,measured,resizing,...n})=>n),edges:canvas.edges.map(({selected,...e})=>e)};
}
export const TABLE_WIDTH=400;
export function boundsOf(node) {
  if(node.type==='dbTable'){
    const height=78+node.data.columns.reduce((sum,c)=>sum+(node.data.collapsed?10:37+(c.fk?32:0)),0);
    return {width:TABLE_WIDTH,height:Math.max(node.measured?.height||0,height)};
  }
  return {width:node.measured?.width||node.width||node.style?.width||180,height:node.measured?.height||node.height||node.style?.height||100};
}
export function groupSelection(canvas) {
  const selected=canvas.nodes.filter(n=>n.selected&&!n.parentId&&n.type!=='groupNode'); if(!selected.length) return canvas;
  const x=Math.min(...selected.map(n=>n.position.x))-30,y=Math.min(...selected.map(n=>n.position.y))-45;
  const width=Math.max(...selected.map(n=>n.position.x+boundsOf(n).width))-x+30;
  const height=Math.max(...selected.map(n=>n.position.y+boundsOf(n).height))-y+30;
  const frame={...makeNode('frame',{x,y}),style:{width,height}};
  const ids=new Set(selected.map(n=>n.id));
  return {...canvas,nodes:[frame,...canvas.nodes.map(n=>ids.has(n.id)?{...n,parentId:frame.id,position:{x:n.position.x-x,y:n.position.y-y},selected:false}:n)]};
}
export function copySelection(canvas) {
  const ids=new Set(canvas.nodes.filter(n=>n.selected).map(n=>n.id));
  let changed=true;while(changed){changed=false;for(const n of canvas.nodes)if(ids.has(n.parentId)&&!ids.has(n.id)){ids.add(n.id);changed=true;}}
  return structuredClone({nodes:canvas.nodes.filter(n=>ids.has(n.id)),edges:canvas.edges.filter(e=>ids.has(e.source)&&ids.has(e.target))});
}
export function pasteSelection(canvas, selection) {
  if(!selection?.nodes.length)return canvas;
  const ids=new Map(selection.nodes.map(n=>[n.id,crypto.randomUUID()]));
  const nodes=selection.nodes.map(n=>{
    const parentId=ids.get(n.parentId);const data=structuredClone(n.data);
    if(n.type==='dbTable')data.columns=data.columns.map(c=>{if(!c.ref)return c;const ref=ids.get(c.ref.tableId);if(ref)return {...c,ref:{...c.ref,tableId:ref}};const clean={...c,fk:false};delete clean.ref;return clean;});
    return {...n,id:ids.get(n.id),data,parentId,position:parentId?n.position:{x:n.position.x+36,y:n.position.y+36},selected:true};
  });
  const edges=selection.edges.filter(e=>e.type!=='dbRelation').map(e=>({...e,id:crypto.randomUUID(),source:ids.get(e.source),target:ids.get(e.target)}));
  return reconcileRelations({...canvas,nodes:[...canvas.nodes.map(n=>({...n,selected:false})),...nodes],edges:[...canvas.edges,...edges]});
}
