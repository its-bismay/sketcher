import { ApiError, body, endpoint, json, objectId } from '@/lib/db/http';
import { filePatch, ownedFile, ownedProject, serialize } from '@/lib/db/files';

export const GET = endpoint(async ({ db, ownerId, params }) => json(serialize(await ownedFile(db, ownerId, params.id))));
export const PATCH = endpoint(async ({ request, db, ownerId, params }) => {
  const { trashed, projectId, ...changes } = await body(request, filePatch);
  const _id = objectId(params.id);
  const set = { ...changes, updatedAt: new Date() };
  if (projectId !== undefined) set.projectId = await ownedProject(db, ownerId, projectId);
  if (trashed !== undefined) {
    set.trashedAt = trashed ? new Date() : null;
    if (trashed) set['share.enabled'] = false;
  }
  const file = await db.collection('files').findOneAndUpdate({ _id, ownerId, ...(trashed === false ? {} : { trashedAt: null }) }, { $set: set }, { returnDocument: 'after' });
  if (!file) throw new ApiError(404, 'File not found.');
  return json(serialize(file));
});
export const DELETE = endpoint(async ({ db, ownerId, params }) => {
  const _id = objectId(params.id);
  const result = await db.collection('files').deleteOne({ _id, ownerId, trashedAt: { $ne: null } });
  if (!result.deletedCount) throw new ApiError(404, 'Trashed file not found.');
  await db.collection('chats').deleteMany({ ownerId, fileId: _id });
  return json({ ok: true });
});
