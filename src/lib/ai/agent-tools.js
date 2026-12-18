import { tool } from 'ai';
import { z } from 'zod';
import { makeNode, makeColumn, updateNodeData, relationId, deleteCanvasElements, groupSelection, persistedCanvas, columnTypes, palette } from '../canvas/model.js';
import { autoLayout } from '../canvas/autoLayout.js';
import { canvasSchema } from '../canvas/schema.js';
import { getIcon, searchIcons } from '../../content/icons/registry.js';

const name=z.string().trim().min(1).max(160);
const text=z.string().max(4000);
const position=z.object({x:z.number().min(-100000).max(100000),y:z.number().min(-100000).max(100000)}).optional();
const columnFields={name,type:z.enum(columnTypes),pk:z.boolean().optional(),fk:z.boolean().optional(),notNull:z.boolean().optional(),unique:z.boolean().optional()};
const column=z.object(columnFields);
const lookup=(nodes,id)=>{const direct=nodes.find(n=>n.id===id);if(direct)return direct;const matches=nodes.filter(n=>(n.data.name||n.data.label)?.toLowerCase()===id.toLowerCase());if(matches.length!==1)throw new Error(matches.length?'Ambiguous node: '+id:'Unknown node: '+id);return matches[0];};
const table=(nodes,id)=>{const n=lookup(nodes,id);if(n.type!=='dbTable')throw new Error('Not a table: '+id);return n;};
const col=(t,id)=>{const c=t.data.columns.find(c=>c.id===id)||t.data.columns.find(c=>c.name.toLowerCase()===id.toLowerCase());if(!c)throw new Error('Unknown column '+t.data.name+'.'+id);return c;};
const ensureUnique=(cols)=>{if(new Set(cols.map(c=>c.name.toLowerCase())).size!==cols.length)throw new Error('Duplicate column name.');if(!cols.some(c=>c.pk))throw new Error('A table must have a primary key.');};
const tableName=(canvas,n,except)=>{if(canvas.nodes.some(t=>t.type==='dbTable'&&t.id!==except&&t.data.name.toLowerCase()===n.toLowerCase()))throw new Error('Table already exists: '+n);};
const point=(canvas,p)=>p||{x:40+(canvas.nodes.length%4)*520,y:40+Math.floor(canvas.nodes.length/4)*480};
const plain=(node)=>({id:node.id,name:node.data.name||node.data.label,type:node.type,position:node.position,...(node.type==='dbTable'?{columns:node.data.columns}:{}),...(node.data.technology?{technology:node.data.technology}:{})});
export function summarizeCanvas(canvas){return {nodes:canvas.nodes.slice(0,150).map(n=>({...plain(n),...(n.type==='dbTable'?{columns:n.data.columns.slice(0,50)}:{})})),edges:canvas.edges.slice(0,250).map(e=>({id:e.id,source:e.source,target:e.target,sourceHandle:e.sourceHandle,targetHandle:e.targetHandle,...e.data})),truncated:canvas.nodes.length>150||canvas.edges.length>250};}
export function summarizeDocument(blocks){return JSON.stringify(blocks).slice(0,16000);}

// All mutating tools share a serial queue, including parallel calls in one Gemini step.
export function createAgentTools({initialCanvas,initialDocument,commit,parseMarkdown,signal}) {
  let canvas=canvasSchema.parse(initialCanvas),document=initialDocument||[],queue=Promise.resolve();
  const wrap=(description,inputSchema,fn)=>tool({description,inputSchema,execute(input){
    const run=queue.then(async()=>{
      try{
        if(signal?.aborted)return {ok:false,error:'Generation stopped.'};
        return await fn(inputSchema.parse(input));
      }catch(error){return {ok:false,error:error.message?.slice(0,400)||'Tool failed.'};}
    });queue=run.catch(()=>{});return run;
  }});
  async function save(next, result, fit=false) {
    const validated=canvasSchema.parse(persistedCanvas(next));
    if(signal?.aborted)throw new Error('Generation stopped.');
    await commit({canvas:validated}, {fit});
    canvas=validated;
    return {ok:true,...result};
  }
  const add=(n)=>save({...canvas,nodes:[...canvas.nodes,n]},{node:plain(n)});
  const newTable=z.object({name,position,columns:z.array(column).min(1).max(100)});
  function buildTable(i,current){
    tableName(current,i.name);const cols=i.columns.map(c=>makeColumn(c.name,c.type,{...c,notNull:c.pk||c.notNull||false}));ensureUnique(cols);
    const n=makeNode('table',point(current,i.position));n.data={...n.data,name:i.name,columns:cols};return n;
  }
  const graphic=(kind,label,p,color)=>{const n=makeNode(kind,point(canvas,p));n.data={...n.data,label,...(color?{color}:{})};return n;};
  return {
    create_table:wrap('Create a new database table with at least one primary key. Use table name in subsequent tools.',newTable,i=>add(buildTable(i,canvas))),
    create_tables:wrap('Create multiple database tables atomically in one call. Prefer this for a new multi-table schema to conserve model requests.',z.object({tables:z.array(newTable).min(1).max(30)}),async i=>{
      let next=canvas;const created=[];
      for(const spec of i.tables){const n=buildTable(spec,next);next={...next,nodes:[...next.nodes,n]};created.push(plain(n));}
      return save(next,{nodes:created});
    }),
    update_table:wrap('Edit an existing table using its ID or exact name. Preserve existing columns and relations unless explicitly changed.',z.object({table:name,rename:name.optional(),add:z.array(column).max(100).optional(),remove:z.array(name).max(100).optional(),modify:z.array(z.object({column:name,changes:z.object({name:name.optional(),type:z.enum(columnTypes).optional(),pk:z.boolean().optional(),fk:z.boolean().optional(),notNull:z.boolean().optional(),unique:z.boolean().optional()})})).max(100).optional()}),async i=>{
      const t=table(canvas.nodes,i.table);if(i.rename)tableName(canvas,i.rename,t.id);
      const remove=new Set((i.remove||[]).map(c=>col(t,c).id));
      const changes=new Map((i.modify||[]).map(m=>[col(t,m.column).id,m.changes]));
      const columns=t.data.columns.filter(c=>!remove.has(c.id)).map(c=>{const n={...c,...changes.get(c.id)};if(n.pk)n.notNull=true;if(!n.fk)delete n.ref;return n;}).concat((i.add||[]).map(c=>makeColumn(c.name,c.type,{...c,notNull:c.pk||c.notNull||false})));
      ensureUnique(columns);return save(updateNodeData(canvas,t.id,{name:i.rename||t.data.name,columns}),{tableId:t.id,name:i.rename||t.data.name});
    }),
    create_relation:wrap('Connect a foreign-key column (from) to its referenced primary or unique key (to). N:1 or 1:1. Match column types. Do not reverse the relationship.',z.object({fromTable:name,fromColumn:name,toTable:name,toColumn:name,cardinality:z.enum(['N:1','1:1','1:N','N:M']).optional(),label:text.optional()}),async i=>{
      const a=table(canvas.nodes,i.fromTable),b=table(canvas.nodes,i.toTable),fk=col(a,i.fromColumn),pk=col(b,i.toColumn);
      if(a.id===b.id&&fk.id===pk.id)throw new Error('Cannot reference the same column.');
      if(!pk.pk&&!pk.unique)throw new Error('Referenced column must be a primary or unique key.');
      if(fk.type!==pk.type)throw new Error('Column types must match: '+fk.type+' versus '+pk.type);
      if(pk.ref?.tableId===a.id&&pk.ref.columnId===fk.id)throw new Error('Reverse relationship already exists.');
      if(i.cardinality==='N:M'||i.cardinality==='1:N')throw new Error('Use N:1 from foreign key to primary key; for N:M create a junction table.');
      let next=updateNodeData(canvas,a.id,{columns:a.data.columns.map(c=>c.id===fk.id?{...c,fk:true,unique:i.cardinality==='1:1'||c.unique,ref:{tableId:b.id,columnId:pk.id}}:c)});
      const id=relationId(a.id,fk.id);next={...next,edges:next.edges.map(e=>e.id===id?{...e,data:{...e.data,cardinality:i.cardinality==='1:1'||fk.unique||fk.pk?'1:1':'N:1',label:i.label||''}}:e)};
      return save(next,{edgeId:id});
    }),
    add_icon:wrap('Add a technology icon. Use search_icons to find registry IDs.',z.object({iconId:name,label:name.optional(),position}),async i=>{
      const icon=getIcon(i.iconId);if(!icon)return {ok:false,error:'Unknown icon ID',suggestions:searchIcons(i.iconId).slice(0,8).map(({id,label})=>({id,label}))};
      return add(makeNode('icon',point(canvas,i.position),{technology:icon.id,label:i.label||icon.label}));
    }),
    add_shape:wrap('Add a labeled rectangle, ellipse or diamond.',z.object({shape:z.enum(['rectangle','ellipse','diamond']),text,position,color:z.enum(palette).optional()}),i=>add(graphic(i.shape,i.text,i.position,i.color))),
    add_text:wrap('Add plain canvas text.',z.object({text,position}),i=>add(graphic('text',i.text,i.position))),
    add_note:wrap('Add a sticky note.',z.object({text,position,color:z.enum(palette).optional()}),i=>add(graphic('note',i.text,i.position,i.color))),
    connect_nodes:wrap('Create a generic connection, not a database FK. For DB endpoints optionally supply column IDs/names.',z.object({source:name,target:name,sourceColumn:name.optional(),targetColumn:name.optional(),label:text.optional(),style:z.enum(['arrow','line','dashed']).optional()}),async i=>{
      const a=lookup(canvas.nodes,i.source),b=lookup(canvas.nodes,i.target);if(a.id===b.id)throw new Error('Select distinct nodes.');
      const handle=(n,c,side)=>n.type==='dbTable'?'col-'+(c?col(n,c):n.data.columns[0]).id+'-'+side:side==='r'?'out':'in';
      if(a.type==='groupNode'||b.type==='groupNode')throw new Error('Connect nodes inside frames, not the frame itself.');
      const sourceHandle=handle(a,i.sourceColumn,'r'),targetHandle=handle(b,i.targetColumn,'l');
      if(canvas.edges.some(e=>e.type==='sketchEdge'&&e.source===a.id&&e.target===b.id&&e.sourceHandle===sourceHandle&&e.targetHandle===targetHandle))throw new Error('Connection already exists.');
      const edge={id:crypto.randomUUID(),type:'sketchEdge',source:a.id,target:b.id,sourceHandle,targetHandle,animated:false,data:{label:i.label||'',arrow:i.style!=='line',dashed:i.style==='dashed'}};
      return save({...canvas,edges:[...canvas.edges,edge]},{edgeId:edge.id});
    }),
    group_nodes:wrap('Group existing root nodes in a labeled frame.',z.object({nodes:z.array(name).min(1).max(100),label:name}),async i=>{
      const ids=new Set(i.nodes.map(id=>lookup(canvas.nodes,id).id));if(canvas.nodes.some(n=>ids.has(n.id)&&(n.parentId||n.type==='groupNode')))throw new Error('Only ungrouped non-frame nodes can be grouped.');
      const next=groupSelection({...canvas,nodes:canvas.nodes.map(n=>({...n,selected:ids.has(n.id)}))});next.nodes[0]={...next.nodes[0],data:{...next.nodes[0].data,label:i.label}};return save(next,{frameId:next.nodes[0].id});
    }),
    move_nodes:wrap('Move nodes to absolute positions (relative for members of a frame).',z.object({moves:z.array(z.object({node:name,x:z.number().min(-100000).max(100000),y:z.number().min(-100000).max(100000)})).min(1).max(100)}),async i=>{
      const moves=new Map(i.moves.map(m=>[lookup(canvas.nodes,m.node).id,{x:m.x,y:m.y}]));return save({...canvas,nodes:canvas.nodes.map(n=>moves.has(n.id)?{...n,position:moves.get(n.id)}:n)},{moved:moves.size});
    }),
    delete_elements:wrap('Delete only explicitly requested nodes or edges. Frame deletion includes its members.',z.object({nodes:z.array(name).max(100).optional(),edges:z.array(name).max(100).optional()}),async i=>{
      const ids=(i.nodes||[]).map(id=>lookup(canvas.nodes,id).id);for(const id of i.edges||[])if(!canvas.edges.some(e=>e.id===id))throw new Error('Unknown edge: '+id);return save(deleteCanvasElements(canvas,ids,i.edges||[]),{deleted:ids.length+(i.edges?.length||0)});
    }),
    clear_canvas:wrap('Clear entire canvas ONLY when the user explicitly requests clearing or replacing it.',z.object({confirm:z.literal(true)}),()=>save({...canvas,nodes:[],edges:[]},{cleared:true})),
    auto_layout:wrap('Arrange the canvas once all edits are done. LR (left-right) is preferred.',z.object({direction:z.enum(['LR','TB']).optional()}),i=>save(autoLayout(canvas,i.direction),{laidOut:canvas.nodes.length},true)),
    read_canvas:wrap('Read the current graph IDs, tables, columns, and edges.',z.object({}),()=>({ok:true,...summarizeCanvas(canvas)})),
    write_document:wrap('Write Markdown into the document as native editable blocks. Append or replace as requested.',z.object({markdown:z.string().min(1).max(50000),mode:z.enum(['append','replace'])}),async i=>{
      const blocks=await parseMarkdown(i.markdown);const next=i.mode==='append'?[...document,...blocks]:blocks;if(next.length>5000)throw new Error('Document too large.');
      if(signal?.aborted)throw new Error('Generation stopped.');await commit({document:next},{});document=next;return {ok:true,blocks:blocks.length,mode:i.mode};
    }),
    search_icons:wrap('Search available software icons by technology name or category.',z.object({query:z.string().max(160)}),i=>({ok:true,icons:searchIcons(i.query).slice(0,30).map(({id,label,category})=>({id,label,category}))})),
  };
}
