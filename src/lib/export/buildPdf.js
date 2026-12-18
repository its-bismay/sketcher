import { jsPDF } from 'jspdf';
import { canvasToImage, diagramBounds } from './canvasToImage';
import { documentToPdf } from './documentToPdf';
export async function buildPdf({file,scope,format,orientation,titleHeader,pageNumbers,exportDate}) {
  const diagram=scope!=='document'?await canvasToImage(file.canvas):null;
  const fit=format==='fit'&&scope==='canvas';
  const bounds=diagramBounds(file.canvas.nodes);
  const chosen=orientation==='auto'?(scope==='canvas'&&bounds.width>bounds.height?'landscape':'portrait'):orientation;
  const paper=fit?[Math.max(80,diagram.width*0.2646+28),Math.max(80,diagram.height*0.2646+38)]:format==='letter'?'letter':'a4';
  const pdf=new jsPDF({unit:'mm',format:paper,orientation:fit?(paper[0]>paper[1]?'landscape':'portrait'):chosen});
  const margin=14;
  function heading(text){pdf.setFont('helvetica','bold');pdf.setFontSize(14);pdf.text(text.slice(0,110),margin,margin);return margin+9;}
  if(scope!=='canvas')documentToPdf(pdf,file.document,{top:titleHeader?heading(file.title):margin,bottom:pageNumbers||exportDate?20:14});
  if(diagram){
    if(scope==='both')pdf.addPage();
    const top=titleHeader?heading(scope==='both'?'Diagram — '+file.title:file.title):margin;
    const w=pdf.internal.pageSize.getWidth()-margin*2,h=pdf.internal.pageSize.getHeight()-top-margin-(pageNumbers||exportDate?8:0);
    const scale=Math.min(w/diagram.width,h/diagram.height);const dw=diagram.width*scale,dh=diagram.height*scale;
    pdf.addImage(diagram.data,'PNG',margin+(w-dw)/2,top,dw,dh);
  }
  for(let page=1;page<=pdf.getNumberOfPages();page++){
    pdf.setPage(page);pdf.setFont('helvetica','normal');pdf.setFontSize(9);const h=pdf.internal.pageSize.getHeight(),w=pdf.internal.pageSize.getWidth();
    if(exportDate)pdf.text(new Date().toLocaleDateString(),margin,h-8);
    if(pageNumbers)pdf.text(page+' / '+pdf.getNumberOfPages(),w-margin,h-8,{align:'right'});
  }
  return pdf;
}
