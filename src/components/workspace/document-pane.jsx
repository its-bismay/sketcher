'use client';
import { useEffect } from 'react';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/shadcn';
import '@blocknote/shadcn/style.css';
import { useTheme } from 'next-themes';
import { Bold, Italic, Underline, List, ListOrdered, ListChecks, Code2, Heading2, Plus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function markdownToBlocks(editor,markdown){return editor.tryParseMarkdownToBlocks(markdown);}
export default function DocumentPane({blocks,title,onChange,readOnly=false,editorRef,onGenerate}) {
  const editor=useCreateBlockNote({initialContent:blocks?.length?blocks:undefined});
  const {resolvedTheme}=useTheme();
  useEffect(()=>{if(editorRef){editorRef.current=editor;return()=>{editorRef.current=null;};}},[editor,editorRef]);
  function block(type,props){editor.focus();const current=editor.getTextCursorPosition().block;editor.updateBlock(current,{type,props});}
  const buttons=[['Bold',Bold,()=>editor.toggleStyles({bold:true})],['Italic',Italic,()=>editor.toggleStyles({italic:true})],['Underline',Underline,()=>editor.toggleStyles({underline:true})],['Heading',Heading2,()=>block('heading',{level:2})],['Bullet list',List,()=>block('bulletListItem')],['Numbered list',ListOrdered,()=>block('numberedListItem')],['Checklist',ListChecks,()=>block('checkListItem')],['Code block',Code2,()=>block('codeBlock')]];
  return <section className="relative flex size-full min-h-0 min-w-0 flex-col bg-background">
    <div className="flex-1 overflow-auto overscroll-contain px-3 pb-20 pt-9 sm:px-6">
      <h1 className="mx-auto mb-5 max-w-3xl break-words px-5 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      <div className="sketcher-document mx-auto max-w-3xl"><BlockNoteView editor={editor} theme={resolvedTheme==='dark'?'dark':'light'} editable={!readOnly} onChange={()=>{if(!readOnly)onChange(editor.document);}}/></div>
      {!readOnly&&!blocks?.some(b=>b.content?.length)&&<div className="mt-12 flex justify-center"><Button variant="outline" onClick={onGenerate}><Sparkles/> Generate document <span className="text-xs text-muted-foreground">⌘ J</span></Button></div>}
    </div>
    {!readOnly&&<div className="absolute bottom-4 left-4 right-4 z-10 flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center gap-0.5 rounded-lg border bg-card p-1 shadow-sm"><Button title="Add paragraph" aria-label="Add paragraph" size="icon-sm" variant="ghost" onClick={()=>{const current=editor.getTextCursorPosition().block;editor.insertBlocks([{type:'paragraph'}],current,'after');editor.focus();}}><Plus/></Button>{buttons.map(([label,Icon,action])=><Button key={label} size="icon-sm" variant="ghost" title={label} aria-label={label} onMouseDown={e=>e.preventDefault()} onClick={action}><Icon/></Button>)}</div>}
  </section>;
}
