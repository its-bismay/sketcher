'use client';
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath } from '@xyflow/react';

export function SketchEdge({id,sourceX,sourceY,targetX,targetY,sourcePosition,targetPosition,data={},selected,type}) {
  const [path,x,y]=getSmoothStepPath({sourceX,sourceY,targetX,targetY,sourcePosition,targetPosition,borderRadius:10});
  const relation=type==='dbRelation',cardinality=data.cardinality||'N:1';
  const markerStart='start-'+id,markerEnd='end-'+id;
  const manyStart=cardinality.startsWith('N'),manyEnd=cardinality.endsWith('N')||cardinality.endsWith('M');
  const stroke=selected?'var(--chart-3)':'var(--muted-foreground)';
  return <>
    <defs>
      {relation&&<marker id={markerStart} viewBox="0 0 12 12" refX="1" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse"><path d={manyStart?'M1 6 L10 1 M1 6 L10 11 M1 6 L10 6':'M4 1 V11'} stroke={stroke} fill="none" strokeWidth="1.3"/></marker>}
      {(relation||data.arrow!==false)&&<marker id={markerEnd} viewBox="0 0 12 12" refX="11" refY="6" markerWidth="10" markerHeight="10" orient="auto"><path d={relation?(manyEnd?'M11 6 L2 1 M11 6 L2 11 M11 6 L2 6':'M7 1 V11'):'M2 1 L11 6 L2 11'} stroke={stroke} fill="none" strokeWidth="1.3"/></marker>}
    </defs>
    <BaseEdge id={id} path={path} style={{stroke,strokeWidth:selected?2.3:1.6,strokeDasharray:data.dashed?'6 5':undefined}} markerStart={relation?'url(#'+markerStart+')':undefined} markerEnd={relation||data.arrow!==false?'url(#'+markerEnd+')':undefined}/>
    {!!(data.label||relation)&&<EdgeLabelRenderer><span className="pointer-events-none absolute rounded bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground" style={{transform:'translate(-50%,-50%) translate('+x+'px,'+y+'px)'}}>{data.label||cardinality}</span></EdgeLabelRenderer>}
  </>;
}
export const editorEdgeTypes={dbRelation:SketchEdge,sketchEdge:SketchEdge};
