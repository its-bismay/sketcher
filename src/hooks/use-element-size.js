'use client';
import { useLayoutEffect, useRef, useState } from 'react';

// Keep the last positive measurement during panel collapse/resize. React Flow must
// never be mounted in a zero-sized host, including offscreen export.
export function useElementSize(){
  const ref=useRef(null);
  const [size,setSize]=useState(null);
  useLayoutEffect(()=>{
    const el=ref.current;if(!el)return;
    function measure(){
      const width=el.clientWidth,height=el.clientHeight;
      if(width>0&&height>0)setSize(old=>old?.width===width&&old?.height===height?old:{width,height});
    }
    measure();const observer=new ResizeObserver(measure);observer.observe(el);
    return ()=>observer.disconnect();
  },[]);
  return [ref,size];
}
