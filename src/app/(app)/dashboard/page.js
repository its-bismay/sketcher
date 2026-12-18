import { requireSession } from '@/lib/auth/session';
import { readyDatabase } from '@/lib/db/client';
import { serialize } from '@/lib/db/files';
import { Dashboard } from '@/components/dashboard/dashboard';
export const metadata = { title: 'Your workspace — Sketcher' };
export default async function DashboardPage() {
  const { user } = await requireSession();
  let files = [], projects = [], error = '';
  try {
    const db = await readyDatabase();
    [files, projects] = await Promise.all([
      db.collection('files').find({ ownerId: user.id }, { projection: { document: 0, canvas: 0 } }).sort({ updatedAt: -1 }).toArray(),
      db.collection('projects').find({ ownerId: user.id }).sort({ name: 1 }).toArray(),
    ]);
  } catch { error = 'Unable to load workspace. Please retry.'; }
  return <Dashboard user={{ name: user.name, email: user.email }} initialFiles={files.map(serialize)} initialProjects={projects.map(serialize)} initialError={error}/>;
}
