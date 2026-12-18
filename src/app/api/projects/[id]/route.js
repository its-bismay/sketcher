import { ApiError, body, endpoint, json, objectId } from '@/lib/db/http';
import { projectSchema, serialize } from '@/lib/db/files';

export const PATCH = endpoint(async ({ request, params, ownerId, db }) => {
  const { name } = await body(request, projectSchema);
  const project = await db.collection('projects').findOneAndUpdate({ _id: objectId(params.id), ownerId }, { $set: { name, updatedAt: new Date() } }, { returnDocument: 'after' });
  if (!project) throw new ApiError(404, 'Project not found.');
  return json(serialize(project));
});
export const DELETE = endpoint(async ({ params, ownerId, db }) => {
  const _id = objectId(params.id);
  const result = await db.collection('projects').deleteOne({ _id, ownerId });
  if (!result.deletedCount) throw new ApiError(404, 'Project not found.');
  await db.collection('files').updateMany({ ownerId, projectId: _id }, { $set: { projectId: null, updatedAt: new Date() } });
  return json({ ok: true });
});
