const WINDOW_MS = 60_000;
const GLOBAL_KEY = 'gemini:global';

/** Atomic provider-wide rolling window; every successful reservation consumes one slot. */
export async function reserveGeminiRequest(collection, { key = GLOBAL_KEY, limit = 10 } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 10) throw new RangeError('Gemini limit must be between 1 and 10');
  const pipeline = [
    { $set: { timestamps: { $filter: { input: { $ifNull: ['$timestamps', []] }, as: 'timestamp', cond: { $gt: ['$$timestamp', { $subtract: ['$$NOW', WINDOW_MS] }] } } } } },
    { $set: { allowed: { $lt: [{ $size: '$timestamps' }, limit] } } },
    { $set: { timestamps: { $cond: ['$allowed', { $concatArrays: ['$timestamps', ['$$NOW']] }, '$timestamps'] }, updatedAt: '$$NOW' } },
    { $set: { retryAfterMs: { $cond: ['$allowed', 0, { $max: [1, { $subtract: [{ $add: [{ $arrayElemAt: ['$timestamps', 0] }, WINDOW_MS] }, '$$NOW'] }] }] } } },
  ];
  const options = { upsert: true, returnDocument: 'after', projection: { allowed: 1, retryAfterMs: 1 } };
  let result;
  try { result = await collection.findOneAndUpdate({ _id: key }, pipeline, options); }
  catch (error) {
    // Concurrent first use can race while creating the shared document.
    if (error?.code !== 11000) throw error;
    result = await collection.findOneAndUpdate({ _id: key }, pipeline, { ...options, upsert: false });
  }
  if (!result) throw new Error('Unable to reserve Gemini request');
  return { allowed: result.allowed, retryAfterMs: result.retryAfterMs };
}

/** Attach at the AI SDK provider fetch boundary to count multi-step calls and retries. */
export function rateLimitedGeminiFetch(collection, { limit = Number(process.env.GEMINI_REQUESTS_PER_MINUTE || '10'), key = GLOBAL_KEY, request = fetch } = {}) {
  return async (input, init) => {
    const reservation = await reserveGeminiRequest(collection, { limit, key });
    if (!reservation.allowed) {
      return Response.json({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Sketcher Gemini request limit reached. Please retry shortly.' } }, { status: 429, headers: { 'Retry-After': String(Math.ceil(reservation.retryAfterMs / 1000)) } });
    }
    return request(input, init);
  };
}
