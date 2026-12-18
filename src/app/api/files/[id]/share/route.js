import { ApiError, body, endpoint, json, objectId } from '@/lib/db/http';
import { newShareId, shareSchema } from '@/lib/db/files';
export const POST = endpoint(async ({ request, params, ownerId, db }) => {
  const { enabled, regenerate } = await body(request, shareSchema);
  const file = await db.collection('files').findOneAndUpdate({ _id: objectId(params.id), ownerId, trashedAt: null }, [
    { $set: { 'share.enabled': enabled, updatedAt: '$$NOW', ...(enabled ? { 'share.shareId': regenerate ? newShareId() : { $ifNull: ['$share.shareId', newShareId()] } } : {}) } },
  ], { returnDocument: 'after' });
  if (!file) throw new ApiError(404, 'File not found.');
  return json(file.share);
});
