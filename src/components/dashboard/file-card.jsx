'use client';

import Link from 'next/link';
import { Copy, FileText, FolderInput, Link2, MoreHorizontal, Pencil, RotateCcw, Trash2, Unlink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

function Thumbnail() {
  return <div aria-hidden="true" className="relative flex h-32 items-center justify-center overflow-hidden bg-muted/40">
    <div className="flex items-center gap-2 text-chart-3 dark:text-chart-1">
      <div className="w-14 rounded-md border border-current/40 bg-card p-2"><div className="mb-2 h-1 w-7 rounded bg-current/50"/><div className="h-1 w-5 rounded bg-current/25"/><div className="mt-1 h-1 w-8 rounded bg-current/25"/></div>
      <div className="h-px w-5 bg-current/50"/>
      <div className="flex flex-col gap-2"><div className="h-7 w-12 rounded border border-current/40 bg-card"/><div className="h-7 w-12 rounded border border-current/40 bg-card"/></div>
    </div>
  </div>;
}
export function FileCard({ file, list, projectName, onAction }) {
  const menu = <DropdownMenu><DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={'Actions for ' + file.title}/> }><MoreHorizontal/></DropdownMenuTrigger><DropdownMenuContent align="end" className="min-w-44">
    {file.trashedAt ? <><DropdownMenuItem onClick={() => onAction('restore', file)}><RotateCcw/> Restore</DropdownMenuItem><DropdownMenuItem variant="destructive" onClick={() => onAction('delete', file)}><Trash2/> Delete forever</DropdownMenuItem></> : <>
      <DropdownMenuItem onClick={() => onAction('rename', file)}><Pencil/> Rename</DropdownMenuItem>
      <DropdownMenuItem onClick={() => onAction('duplicate', file)}><Copy/> Duplicate</DropdownMenuItem>
      <DropdownMenuItem onClick={() => onAction('move', file)}><FolderInput/> Move to project</DropdownMenuItem>
      <DropdownMenuItem onClick={() => onAction('share', file)}><Link2/> {file.share.enabled ? 'Copy share link' : 'Enable share link'}</DropdownMenuItem>
      {file.share.enabled && <DropdownMenuItem onClick={() => onAction('unshare', file)}><Unlink/> Disable share link</DropdownMenuItem>}
      <DropdownMenuItem variant="destructive" onClick={() => onAction('trash', file)}><Trash2/> Move to trash</DropdownMenuItem>
    </>}
  </DropdownMenuContent></DropdownMenu>;
  const content = <><div className="flex min-w-0 items-center gap-2"><FileText className="size-4 shrink-0 text-muted-foreground"/><span className="truncate font-medium">{file.title}</span></div><div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{projectName && <span>{projectName} ·</span>}<time dateTime={file.updatedAt}>{new Date(file.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</time>{file.share.enabled && <Badge variant="outline">Shared</Badge>}</div></>;
  return <article className={list ? 'flex items-center justify-between gap-4 border-b px-3 py-3 hover:bg-muted/30' : 'overflow-hidden rounded-xl border bg-card transition-colors hover:border-muted-foreground/40'}>
    {!list && (file.trashedAt ? <Thumbnail/> : <Link href={'/w/' + file.id} tabIndex={-1} aria-hidden="true"><Thumbnail/></Link>)}
    <div className={list ? 'flex min-w-0 flex-1 items-center justify-between gap-3' : 'flex items-start justify-between gap-2 p-4'}>
      {file.trashedAt ? <div className="min-w-0">{content}</div> : <Link href={'/w/' + file.id} className="min-w-0 flex-1">{content}</Link>}
      {menu}
    </div>
  </article>;
}
