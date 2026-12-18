// Preserve editable BlockNote JSON and code samples, but do not persist executable URLs
// or prototype keys. Labels are rendered as text, never injected as HTML.
const blockedKeys=new Set(['__proto__','constructor','prototype']);
const urlKeys=new Set(['href','url','src']);
const allowedProtocols=new Set(['http:','https:','mailto:','tel:']);
const blockTypes=new Set(['audio','bulletListItem','checkListItem','codeBlock','divider','file','heading','image','numberedListItem','paragraph','quote','table','toggleListItem','video']);
function safeUrl(value){
  if(typeof value!=='string')return '';
  try{return allowedProtocols.has(new URL(value,'https://sketcher.invalid').protocol)?value:'';}catch{return '';}
}
function clean(value){
  if(Array.isArray(value))return value.map(clean);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>!blockedKeys.has(key)).map(([key,item])=>[key,urlKeys.has(key)?safeUrl(item):clean(item)]));
  return value;
}
export function validDocument(blocks,depth=0){
  return depth<32&&Array.isArray(blocks)&&blocks.every(block=>block&&typeof block==='object'&&blockTypes.has(block.type)&&
    (block.children===undefined||validDocument(block.children,depth+1)));
}
export function sanitizeDocument(blocks){return clean(blocks);}
