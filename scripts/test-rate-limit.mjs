import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { rateLimitedGeminiFetch } from '../src/lib/ai/rate-limit.mjs';

const mongo = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
const key = `test:${randomUUID()}`;
const collection = mongo.db(process.env.MONGODB_DB).collection('_sketcher_env_checks');
let upstream = 0;
try {
  await mongo.connect();
  const limitedFetch = rateLimitedGeminiFetch(collection, { key, limit: 10, request: async () => { upstream++; return new Response('ok'); } });
  const results = await Promise.all(Array.from({ length: 15 }, () => limitedFetch('https://example.invalid')));
  assert.equal(results.filter(r => r.status === 200).length, 10);
  assert.equal(results.filter(r => r.status === 429).length, 5);
  assert.equal(upstream, 10);
  assert.ok(results.filter(r => r.status === 429).every(r => Number(r.headers.get('Retry-After')) > 0));
  console.log('PASS 15 concurrent reservations: 10 forwarded, 5 rate limited with Retry-After');
  await collection.updateOne({ _id: key }, { $set: { timestamps: Array(10).fill(new Date(Date.now() - 61_000)) } });
  assert.equal((await limitedFetch('https://example.invalid')).status, 200);
  console.log('PASS Expired rolling-window slots are released');
} catch (error) {
  console.error('FAIL rate limiter verification:', error?.name ?? 'Error');
  process.exitCode = 1;
} finally {
  await collection.deleteOne({ _id: key }).catch(() => { process.exitCode = 1; });
  await mongo.close();
}
