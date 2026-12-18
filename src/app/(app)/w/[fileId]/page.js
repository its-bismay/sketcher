import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/auth/session';
import { readyDatabase } from '@/lib/db/client';
import { ownedFile, serialize } from '@/lib/db/files';
import { ApiError } from '@/lib/db/http';
import Workspace from '@/components/workspace/workspace';

export default async function WorkspacePage({ params }) {
  const session = await requireSession();
  let file;
  try { file = await ownedFile(await readyDatabase(), session.user.id, (await params).fileId); }
  catch (error) { if (error instanceof ApiError && error.status === 404) notFound(); throw error; }
  return <Workspace key={file._id.toString()} initialFile={serialize(file)}/>;
}
