'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function ActionDialog({ action, projects, onClose, onSubmit }) {
  const [value, setValue] = useState(action.item?.title || action.item?.name || '');
  const [project, setProject] = useState(action.item?.projectId || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const titles = { rename: 'Rename file', projectRename: 'Rename project', projectCreate: 'New project', projectDelete: 'Delete project?', delete: 'Delete file forever?', move: 'Move to project', share: 'Enable public link?' };
  const destructive = ['delete', 'projectDelete'].includes(action.type);
  const needsName = ['rename','projectRename','projectCreate'].includes(action.type);
  const description = action.type === 'delete' ? 'This permanently deletes the file and its chats.' : action.type === 'projectDelete' ? 'Files in this project will be moved to your main file collection.' : action.type === 'share' ? 'Anyone with this link can view the file. You can turn sharing off at any time.' : 'Changes are saved to your workspace.';
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await onSubmit(action, needsName ? value.trim() : project || null); onClose(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent>
    <DialogHeader><DialogTitle>{titles[action.type]}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
    <form onSubmit={submit} className="space-y-4">
      {needsName && <div className="space-y-2"><Label htmlFor="action-name">Name</Label><Input id="action-name" value={value} onChange={e => setValue(e.target.value)} required maxLength={160}/></div>}
      {action.type === 'move' && <div className="space-y-2"><Label htmlFor="destination">Project</Label><select id="destination" value={project} onChange={e => setProject(e.target.value)} className="h-10 w-full rounded-lg border bg-background px-3"><option value="">All files (root)</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter><Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" variant={destructive ? 'destructive' : 'default'} disabled={busy}>{busy ? 'Saving…' : destructive ? 'Delete' : action.type === 'share' ? 'Enable link' : 'Save'}</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>;
}
