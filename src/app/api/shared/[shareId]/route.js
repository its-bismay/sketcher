import { ApiError, endpoint, json } from '@/lib/db/http';
import { publicFile, sharedFile } from '@/lib/db/files';
export const GET = endpoint(async ({ db, params }) => {
  const file = await sharedFile(db, params.shareId);
  if (!file) throw new ApiError(404, 'Shared file not found.');
  return json(publicFile(file));
}, { publicRead: true });
