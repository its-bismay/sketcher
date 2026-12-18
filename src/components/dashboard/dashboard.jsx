'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, FilePlus2, Files, Folder, FolderPlus, Grid2X2, LayoutList, Link2, LogOut, LoaderCircle, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Logo } from '@/components/layout/logo';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { authClient } from '@/lib/auth/client';
import { api } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { FileCard } from './file-card';
import { ActionDialog } from './action-dialog';

const tabs = [{ id: 'all', label: 'All files', Icon: Files }, { id: 'shared', label: 'Shared', Icon: Link2 }, { id: 'trash', label: 'Trash', Icon: Trash2 }];

export function Dashboard({ user, initialFiles, initialProjects, initialError }) {
  const router = useRouter();
  const [files, setFiles] = useState(initialFiles);
  const [projects, setProjects] = useState(initialProjects);
  const [view, setView] = useState('all');
  const [search, setSearch] = useState('');
  const [list, setList] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null);

  async function refresh() {
    setLoading(true);
    try {
      const [f, p] = await Promise.all([api('/api/files'), api('/api/projects')]);
      setFiles(f); setProjects(p); setError('');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  const project = projects.find(p => p.id === view);
  const title = project?.name || tabs.find(t => t.id === view)?.label || 'All files';
  const visible = files.filter(f => (view === 'trash' ? !!f.trashedAt : !f.trashedAt)
    && (view !== 'shared' || f.share.enabled)
    && (!project || f.projectId === project.id)
    && f.title.toLowerCase().includes(search.trim().toLowerCase()));

  async function createFile() {
    if (busy) return;
    setBusy(true);
    try {
      const file = await api('/api/files', { method: 'POST', data: { projectId: project?.id || null } });
      toast.success('Workspace created.');
      router.push('/w/' + file.id);
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  }
  async function copyShare(shareId) {
    const url = new URL('/s/' + shareId, window.location.origin).href;
    try { await navigator.clipboard.writeText(url); toast.success('Share link copied.'); }
    catch { toast.info(url, { duration: 12000 }); }
  }
  async function perform(action, item, value) {
    const path = '/api/files/' + item?.id;
    if (action === 'rename') await api(path, { method: 'PATCH', data: { title: value } });
    if (action === 'move') await api(path, { method: 'PATCH', data: { projectId: value } });
    if (action === 'duplicate') await api(path + '/duplicate', { method: 'POST' });
    if (action === 'trash' || action === 'restore') await api(path, { method: 'PATCH', data: { trashed: action === 'trash' } });
    if (action === 'delete') await api(path, { method: 'DELETE' });
    if (action === 'share') {
      const share = item.share.enabled ? item.share : await api(path + '/share', { method: 'POST', data: { enabled: true } });
      await copyShare(share.shareId);
    } else if (action === 'unshare') await api(path + '/share', { method: 'POST', data: { enabled: false } });
    if (action === 'projectCreate') {
      const created = await api('/api/projects', { method: 'POST', data: { name: value } }); setView(created.id);
    }
    if (action === 'projectRename') await api('/api/projects/' + item.id, { method: 'PATCH', data: { name: value } });
    if (action === 'projectDelete') {
      await api('/api/projects/' + item.id, { method: 'DELETE' });
      if (view === item.id) setView('all');
    }
    await refresh();
    if (action !== 'share') toast.success('Workspace updated.');
  }
  async function fileAction(action, item) {
    if (['rename', 'delete', 'move'].includes(action) || (action === 'share' && !item.share.enabled)) {
      setDialog({ type: action, item }); return;
    }
    try { await perform(action, item); } catch (err) { toast.error(err.message); }
  }
  async function signOut() {
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message);
      router.replace('/login'); router.refresh();
    } catch (err) { toast.error(err.message); }
  }
  return <div className="min-h-svh md:grid md:grid-cols-[245px_minmax(0,1fr)]">
    <aside className="flex flex-col gap-5 border-b bg-sidebar px-4 py-5 text-sidebar-foreground md:sticky md:top-0 md:h-svh md:border-r md:border-b-0">
      <div className="flex items-center justify-between"><Logo/><ThemeToggle/></div>
      <div className="flex items-center gap-3 rounded-lg border bg-card p-3">
        <Avatar><AvatarFallback className="bg-chart-1/20 text-foreground">{user.name?.slice(0, 2).toUpperCase() || 'S'}</AvatarFallback></Avatar>
        <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{user.name || 'My workspace'}</div><div className="truncate text-xs text-muted-foreground">Personal workspace</div></div>
      </div>
      <nav aria-label="Files" className="flex flex-wrap gap-1 md:flex-col">
        {tabs.map(({ id, label, Icon }) => <Button key={id} variant="ghost" onClick={() => { setView(id); setSearch(''); }} aria-current={view === id ? 'page' : undefined} className={cn('justify-start gap-3', view === id && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground')}><Icon className="size-4"/>{label}</Button>)}
      </nav>
      <div className="min-h-0 md:flex-1 md:overflow-y-auto">
        <div className="flex items-center justify-between px-2 pb-2"><h2 className="text-xs font-medium text-muted-foreground">Projects</h2><Button variant="ghost" size="icon-sm" aria-label="Create project" onClick={() => setDialog({ type: 'projectCreate' })}><FolderPlus/></Button></div>
        <div className="grid gap-1">{projects.map(p => <div key={p.id} className={cn('flex items-center rounded-lg', view === p.id && 'bg-sidebar-accent')}>
          <Button variant="ghost" className="min-w-0 flex-1 justify-start" aria-current={view === p.id ? 'page' : undefined} onClick={() => { setView(p.id); setSearch(''); }}><Folder/><span className="truncate">{p.name}</span></Button>
          <DropdownMenu><DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={'Actions for ' + p.name}/> }><MoreHorizontal/></DropdownMenuTrigger><DropdownMenuContent align="end" className="min-w-40"><DropdownMenuItem onClick={() => setDialog({ type: 'projectRename', item: p })}><Pencil/>Rename</DropdownMenuItem><DropdownMenuItem variant="destructive" onClick={() => setDialog({ type: 'projectDelete', item: p })}><Trash2/>Delete project</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
        </div>)}</div>
        {!projects.length && <button onClick={() => setDialog({ type: 'projectCreate' })} className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground"><Plus className="size-4"/>New project</button>}
      </div>
      <div className="flex items-center justify-between gap-2 border-t pt-4"><div className="min-w-0"><p className="truncate text-xs text-muted-foreground">{user.email}</p></div><Button variant="ghost" size="icon-sm" aria-label="Sign out" onClick={signOut}><LogOut/></Button></div>
    </aside>
    <main className="min-w-0 px-5 py-8 sm:px-10 lg:px-14 lg:py-12">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-sm text-muted-foreground"><span>Workspace</span><span>/</span><span className="text-foreground">{title}</span></div>{view !== 'trash' && <Button onClick={createFile} disabled={busy}>{busy?<LoaderCircle className="animate-spin motion-reduce:animate-none"/>:<Plus/>}{busy ? 'Creating…' : 'New file'}</Button>}</div>
        <div className="mt-10 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold tracking-tight">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{view === 'trash' ? 'Restore files or delete them permanently.' : view === 'shared' ? 'Files with an active public link.' : 'Manage your diagrams and technical documents.'}</p></div></div>
        {view === 'all' && !search && <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <button onClick={createFile} disabled={busy} className="flex items-center gap-4 rounded-xl border bg-card p-5 text-left hover:bg-muted/40"><div className="rounded-lg bg-chart-1/20 p-3 text-chart-3 dark:text-chart-1"><FilePlus2 className="size-6"/></div><div className="flex-1"><p className="font-medium">Blank workspace</p><p className="mt-1 text-sm text-muted-foreground">Create a new design file</p></div>{busy?<LoaderCircle className="size-4 animate-spin text-chart-3 motion-reduce:animate-none dark:text-chart-1"/>:<ArrowUpRight className="size-4 text-muted-foreground"/>}</button>
          <button onClick={() => setDialog({ type: 'projectCreate' })} className="flex items-center gap-4 rounded-xl border bg-card p-5 text-left hover:bg-muted/40"><div className="rounded-lg bg-muted p-3"><FolderPlus className="size-6"/></div><div className="flex-1"><p className="font-medium">New project</p><p className="mt-1 text-sm text-muted-foreground">Organize related files</p></div><ArrowUpRight className="size-4 text-muted-foreground"/></button>
        </div>}
        <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <h2 className="font-medium">{visible.length} {visible.length === 1 ? 'file' : 'files'}</h2><div className="flex flex-wrap items-center gap-2"><search className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input type="search" aria-label="Search files" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search files" className="w-44 pl-9 sm:w-56"/></search><div className="flex rounded-lg border p-0.5"><Button size="icon-sm" variant={list ? 'ghost' : 'secondary'} aria-label="Grid view" aria-pressed={!list} onClick={() => setList(false)}><Grid2X2/></Button><Button size="icon-sm" variant={list ? 'secondary' : 'ghost'} aria-label="List view" aria-pressed={list} onClick={() => setList(true)}><LayoutList/></Button></div></div>
        </div>
        {error ? <div role="alert" className="mt-6 flex items-center justify-between gap-3 rounded-lg border p-4 text-sm text-destructive">{error}<Button variant="outline" onClick={refresh}>Retry</Button></div> : loading ? <div aria-busy="true" className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1,2,3].map(i => <div key={i} className="h-44 animate-pulse motion-reduce:animate-none rounded-xl bg-muted"/>)}</div> : visible.length ? <div className={cn('mt-5', list ? 'flex flex-col' : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3')}>{visible.map(f => <FileCard key={f.id} list={list} file={f} projectName={projects.find(p => p.id === f.projectId)?.name} onAction={fileAction}/>)}</div> : <div className="flex flex-col items-center rounded-xl border border-dashed px-5 py-16 text-center mt-5"><Files className="mb-3 size-8 text-muted-foreground"/><h3 className="font-medium">{search ? 'No matching files' : view === 'trash' ? 'Trash is empty' : view === 'shared' ? 'No shared files' : 'No files yet'}</h3><p className="mt-1 text-sm text-muted-foreground">{search ? 'Try a different search.' : view === 'all' || project ? 'Create a file to start your first design.' : 'Files will appear here when available.'}</p>{!search && (view === 'all' || project) && <Button className="mt-4" onClick={createFile} disabled={busy}>{busy?<LoaderCircle className="animate-spin motion-reduce:animate-none"/>:<Plus/>}{busy?'Creating…':'New file'}</Button>}</div>}
      </div>
    </main>
    {dialog && <ActionDialog key={dialog.type + (dialog.item?.id || '')} action={dialog} projects={projects} onClose={() => setDialog(null)} onSubmit={(a, value) => perform(a.type, a.item, value)}/>}
  </div>;
}
