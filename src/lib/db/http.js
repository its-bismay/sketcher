import { ObjectId } from 'mongodb';
import { getAuth } from '../auth/server.js';
import { readyDatabase } from './client.js';

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function objectId(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw new ApiError(404, 'Not found.');
  return new ObjectId(value);
}
export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}
export async function body(request, schema) {
  const raw = await request.text();
  if (Buffer.byteLength(raw) > 2_000_000) throw new ApiError(413, 'Request is too large.');
  let value;
  try { value = JSON.parse(raw); } catch { throw new ApiError(400, 'Invalid JSON.'); }
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message || 'Invalid input.');
  return parsed.data;
}
export function endpoint(handler, { publicRead = false } = {}) {
  return async (request, context) => {
    try {
      let ownerId;
      if (!publicRead) {
        if (!['GET', 'HEAD'].includes(request.method)) {
          const origin = request.headers.get('origin');
          const expected = new URL(process.env.BETTER_AUTH_URL).origin;
          if (origin && origin !== expected) throw new ApiError(403, 'Invalid request origin.');
          if (request.headers.get('sec-fetch-site') === 'cross-site') throw new ApiError(403, 'Invalid request origin.');
        }
        const session = await getAuth().api.getSession({ headers: request.headers });
        if (!session) throw new ApiError(401, 'Please sign in.');
        ownerId = session.user.id;
      }
      const db = await readyDatabase();
      return await handler({ request, params: await context?.params, ownerId, db });
    } catch (error) {
      if (error instanceof ApiError) return json({ error: error.message }, error.status);
      console.error('Sketcher request failed:', error?.name);
      return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  };
}
