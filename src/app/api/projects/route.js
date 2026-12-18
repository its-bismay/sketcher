import { body, endpoint, json } from '@/lib/db/http';
import { projectSchema, serialize } from '@/lib/db/files';

export const GET = endpoint(async ({ db, ownerId }) => json((await db.collection('projects').find({ ownerId }).sort({ name: 1 }).toArray()).map(serialize)));
export const POST = endpoint(async ({ request, db, ownerId }) => {
  const { name } = await body(request, projectSchema);
  const project = { ownerId, name, createdAt: new Date(), updatedAt: new Date() };
  const { insertedId } = await db.collection('projects').insertOne(project);
  return json(serialize({ ...project, _id: insertedId }), 201);
});
