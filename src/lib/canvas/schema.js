import { z } from 'zod';
import { columnTypes, palette, reconcileRelations } from './model.js';

const key=z.string().min(1).max(160).regex(/^[A-Za-z0-9_.:-]+$/);
const label=z.string().max(4000);
const coord=z.number().min(-1000000).max(1000000);
const dimension=z.number().min(1).max(20000);
const position=z.object({x:coord,y:coord});
const column=z.object({id:key,name:z.string().max(160),type:z.enum(columnTypes),pk:z.boolean().optional(),fk:z.boolean().optional(),notNull:z.boolean().optional(),unique:z.boolean().optional(),ref:z.object({tableId:key,columnId:key}).optional()});
const graphicData=z.object({label:label.optional(),color:z.enum(palette).optional(),technology:key.optional(),shape:z.enum(['rectangle','ellipse','diamond','text','note','frame']).optional(),fontSize:z.number().min(10).max(48).optional(),dashed:z.boolean().optional()});
const nodeBase={id:key,position,parentId:key.optional(),style:z.object({width:dimension.optional(),height:dimension.optional()}).optional(),width:dimension.optional(),height:dimension.optional(),zIndex:z.number().min(-100).max(100).optional()};
const table=z.object({...nodeBase,type:z.literal('dbTable'),data:z.object({name:z.string().max(160),columns:z.array(column).max(300),color:z.enum(palette).optional(),collapsed:z.boolean().optional()})});
const graphic=z.object({...nodeBase,type:z.enum(['iconNode','shapeNode','textNode','stickyNode','groupNode']),data:graphicData});
const edge=z.object({id:key,source:key,target:key,sourceHandle:key.nullable().optional(),targetHandle:key.nullable().optional(),type:z.enum(['dbRelation','sketchEdge']),data:z.object({label:label.optional(),arrow:z.boolean().optional(),dashed:z.boolean().optional(),cardinality:z.enum(['1:1','1:N','N:1','N:M']).optional()}).optional(),animated:z.literal(false).optional()});
export const canvasSchema=z.object({nodes:z.array(z.union([table,graphic])).max(2000),edges:z.array(edge).max(5000),viewport:z.object({x:coord,y:coord,zoom:z.number().min(.01).max(20)})}).superRefine((canvas,ctx)=>{
  const ids=new Map(canvas.nodes.map(n=>[n.id,n]));
  if(ids.size!==canvas.nodes.length)ctx.addIssue({code:'custom',message:'Duplicate node IDs.'});
  if(new Set(canvas.edges.map(e=>e.id)).size!==canvas.edges.length)ctx.addIssue({code:'custom',message:'Duplicate edge IDs.'});
  for(const n of canvas.nodes){
    if(n.parentId&&(!ids.has(n.parentId)||ids.get(n.parentId).type!=='groupNode'||ids.get(n.parentId).parentId))ctx.addIssue({code:'custom',message:'Invalid frame reference.'});
    if(n.type==='dbTable'&&new Set(n.data.columns.map(c=>c.id)).size!==n.data.columns.length)ctx.addIssue({code:'custom',message:'Duplicate column IDs.'});
  }
}).transform(reconcileRelations);
