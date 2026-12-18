export function inlineText(content) {
  if(typeof content==='string')return content;
  if(Array.isArray(content))return content.map(item=>item.text??inlineText(item.content)).join('');
  if(content?.rows)return content.rows.map(row=>row.cells.map(cell=>inlineText(cell?.content??cell)).join(' | ')).join('\n');
  return '';
}
/** Native PDF text remains selectable, unlike HTML screenshots. */
export function documentToPdf(pdf,blocks,{margin=14,top=14,bottom=14}={}) {
  let y=top;
  const pageWidth=()=>pdf.internal.pageSize.getWidth();
  const pageHeight=()=>pdf.internal.pageSize.getHeight();
  function line(text,size,style,indent=0,mono=false){
    pdf.setFont(mono?'courier':'helvetica',style);pdf.setFontSize(size);
    const height=size*0.46;
    const lines=pdf.splitTextToSize(text||' ',Math.max(20,pageWidth()-margin*2-indent));
    for(const value of lines){if(y+height>pageHeight()-bottom){pdf.addPage();y=margin;}pdf.text(value,margin+indent,y+height);y+=height;}
    y+=2;
  }
  function walk(items,depth=0) {
    let number=0;
    for(const b of items||[]){
      const text=inlineText(b.content),indent=Math.min(depth*5,25);
      if(b.type!=='numberedListItem')number=0;
      switch(b.type){
        case 'heading': y+=3;line(text,Math.max(13,22-(b.props?.level||1)*2),'bold',indent);break;
        case 'bulletListItem':line('- '+text,11,'normal',indent+3);break;
        case 'numberedListItem':line(++number+'. '+text,11,'normal',indent+3);break;
        case 'checkListItem':line((b.props?.checked?'[x] ':'[ ] ')+text,11,'normal',indent+3);break;
        case 'codeBlock': for(const code of text.split('\n')) line(code,9,'normal',indent+3,true);break;
        case 'table': for(const row of text.split('\n'))line(row,10,'normal',indent);break;
        case 'image':case 'video':case 'audio':case 'file':line('[Media] '+(b.props?.caption||b.props?.name||''),10,'italic',indent);break;
        default:line(text,11,'normal',indent);
      }
      if(b.children?.length)walk(b.children,depth+1);
    }
  }
  walk(blocks);
}
