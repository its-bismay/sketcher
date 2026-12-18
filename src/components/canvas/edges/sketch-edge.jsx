'use client';
import { useId,useMemo } from 'react';
import { BaseEdge, EdgeLabelRenderer } from '@xyflow/react';
import { routeWire } from '@/lib/canvas/wire-routing';
import { useCanvasNode } from '../node-context';

export function SketchEdge({id,source,target,sourceX,sourceY,targetX,targetY,data={},selected,type}) {
  const {connectionView,activeConnections,obstacles}=useCanvasNode();
  const info=connectionView?.byEdge.get(id),lane=info?.lane||0;
  const {path,labelX:x,labelY:y}=useMemo(()=>routeWire({sourceX,sourceY,targetX,targetY,source,target,obstacles,lane}),[sourceX,sourceY,targetX,targetY,source,target,obstacles,lane]);
  const relation=type==='dbRelation',cardinality=data.cardinality||'N:1';
  const markerId=useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const markerStart='start-'+markerId,markerEnd='end-'+markerId;
  const manyStart=cardinality.startsWith('N'),manyEnd=cardinality.endsWith('N')||cardinality.endsWith('M');
  const highlighted=selected||activeConnections?.has(id),muted=activeConnections?.size>0&&!highlighted;
  const stroke=info?.color||'var(--muted-foreground)';
  const width=highlighted?3.7:2.4;
  return <g opacity={muted ? .18 : 1}>
    <title>{info?info.sourceLabel+' → '+info.targetLabel+(relation?' ('+cardinality+')':''):data.label||'Connection'}</title>
    <defs>
      {relation&&<marker id={markerStart} viewBox="0 0 12 12" refX="1" refY="6" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d={manyStart?'M1 6 L10 1 M1 6 L10 11 M1 6 L10 6':'M4 1 V11'} stroke={stroke} fill="none" strokeWidth="1.6"/></marker>}
      {(relation||data.arrow!==false)&&<marker id={markerEnd} viewBox="0 0 12 12" refX="11" refY="6" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d={relation?(manyEnd?'M11 6 L2 1 M11 6 L2 11 M11 6 L2 6':'M7 1 V11'):'M2 1 L11 6 L2 11'} stroke={stroke} fill="none" strokeWidth="1.6"/></marker>}
    </defs>
    {highlighted&&<path d={path} stroke="var(--background)" strokeWidth={width+5} fill="none" pointerEvents="none"/>}
    <BaseEdge id={id} path={path} interactionWidth={18} style={{stroke,strokeWidth:width,strokeLinecap:'round',strokeLinejoin:'round',strokeDasharray:data.dashed?'7 5':undefined}} markerStart={relation?'url(#'+markerStart+')':undefined} markerEnd={relation||data.arrow!==false?'url(#'+markerEnd+')':undefined}/>
    {!!(data.label||highlighted&&relation)&&!muted&&<EdgeLabelRenderer><span className="pointer-events-none absolute rounded border bg-card px-1.5 py-0.5 text-[10px] font-medium text-card-foreground" style={{transform:'translate(-50%,-50%) translate('+x+'px,'+y+'px)'}}>{data.label||cardinality}</span></EdgeLabelRenderer>}
  </g>;
}
export const editorEdgeTypes={dbRelation:SketchEdge,sketchEdge:SketchEdge};
