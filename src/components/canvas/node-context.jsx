'use client';
import { createContext, useContext } from 'react';
export const NodeContext=createContext({readOnly:true,update:()=>{},nodes:[],checkpoint:()=>{}});
export const useCanvasNode=()=>useContext(NodeContext);
