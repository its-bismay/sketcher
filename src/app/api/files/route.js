import { body, endpoint, json } from '@/lib/db/http';
import { fileCreate, ownedProject, initialFile, serialize } from '@/lib/db/files';

export const GET = endpoint(async ({ db, ownerId }) => {
  const files = await db.collection('files').find({ ownerId }, { projection: { document: 0, canvas: 0 } }).sort({ updatedAt: -1 }).toArray();
  return json(files.map(serialize));
});
export const POST = endpoint(async ({ request, ownerId, db }) => {
  const input = await body(request, fileCreate);
  const projectId = await ownedProject(db, ownerId, input.projectId);
  const file = initialFile(ownerId, input.title, projectId);
  const { insertedId } = await db.collection('files').insertOne(file);
  return json(serialize({ ...file, _id: insertedId }), 201);
});
