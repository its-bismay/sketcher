import { endpoint, json } from '@/lib/db/http';
import { initialFile, ownedFile, serialize } from '@/lib/db/files';
export const POST = endpoint(async ({ db, ownerId, params }) => {
  const original = await ownedFile(db, ownerId, params.id);
  const file = { ...initialFile(ownerId, original.title.slice(0, 153) + ' (copy)', original.projectId), document: original.document, canvas: original.canvas, layoutMode: original.layoutMode };
  const { insertedId } = await db.collection('files').insertOne(file);
  return json(serialize({ ...file, _id: insertedId }), 201);
});
