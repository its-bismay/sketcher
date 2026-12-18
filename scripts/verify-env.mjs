import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { google } from '@ai-sdk/google';
import { generateText, tool, isStepCount } from 'ai';
import { z } from 'zod';

const required = ['NEXT_PUBLIC_APP_URL', 'MONGODB_URI', 'MONGODB_DB', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_GENERATIVE_AI_API_KEY', 'GEMINI_MODEL'];
let failures = 0;
function report(name, passed, detail = '') {
  if (!passed) failures++;
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}
// Error messages and stacks may embed credentials/URLs. Only emit safe codes.
function errorCode(error) {
  const status = error?.statusCode ?? error?.status;
  if (Number.isInteger(status)) return `HTTP ${status}`;
  const code = error?.cause?.code ?? error?.code ?? error?.name;
  return typeof code === 'string' && /^[A-Za-z_][A-Za-z0-9_]{0,60}$/.test(code) ? code : 'request failed';
}
for (const key of required) report(key, Boolean(process.env[key]?.trim()));
const env = process.env;
report('Gemini request limit configuration', Number.isInteger(Number(env.GEMINI_REQUESTS_PER_MINUTE || 10)) && Number(env.GEMINI_REQUESTS_PER_MINUTE || 10) >= 1 && Number(env.GEMINI_REQUESTS_PER_MINUTE || 10) <= 10);
report('Better Auth secret length', (env.BETTER_AUTH_SECRET?.length ?? 0) >= 32);
report('Google OAuth client ID format', /^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_CLIENT_ID ?? ''));
try {
  const url = new URL(env.BETTER_AUTH_URL);
  const appUrl = new URL(env.NEXT_PUBLIC_APP_URL);
  const valid = ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash && url.pathname === '/' && appUrl.origin === url.origin;
  report('Auth and app base URLs', valid);
  if (valid) console.log(`INFO Register OAuth redirect: ${url.origin}/api/auth/callback/google`);
} catch { report('Auth and app base URLs', false); }
console.log('INFO Google OAuth credentials and actual sign-in must be tested manually in Phase 2.');

if (env.MONGODB_URI && env.MONGODB_DB) {
  let client;
  try {
    client = new MongoClient(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000, socketTimeoutMS: 15000 });
    await client.connect();
    const db = client.db(env.MONGODB_DB);
    await db.command({ ping: 1 });
    report('MongoDB connection and ping', true);
    const scratch = db.collection('_sketcher_env_checks');
    const id = randomUUID();
    try {
      const inserted = await scratch.insertOne({ _id: id, createdAt: new Date() });
      report('MongoDB temporary write', inserted.acknowledged);
    } catch (error) { report('MongoDB temporary write', false, errorCode(error)); }
    finally {
      try { const deleted = await scratch.deleteOne({ _id: id }); report('MongoDB temporary document cleanup', deleted.deletedCount === 1); }
      catch (error) { report('MongoDB temporary document cleanup', false, errorCode(error)); }
    }
  } catch (error) { report('MongoDB connection and ping', false, errorCode(error)); }
  finally { await client?.close().catch(() => {}); }
} else report('MongoDB verification', false, 'configuration missing');

let modelAvailable = false;
if (env.GOOGLE_GENERATIVE_AI_API_KEY && env.GEMINI_MODEL) {
  try {
    const models = [];
    let pageToken;
    const seen = new Set();
    do {
      const url = new URL('https://generativelanguage.googleapis.com/v1beta/models');
      url.searchParams.set('pageSize', '100');
      if (pageToken) url.searchParams.set('pageToken', pageToken);
      const response = await fetch(url, { headers: { 'x-goog-api-key': env.GOOGLE_GENERATIVE_AI_API_KEY }, signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw Object.assign(new Error(), { status: response.status });
      const data = await response.json();
      models.push(...(data.models ?? []));
      pageToken = data.nextPageToken;
      if (pageToken && seen.has(pageToken)) throw new Error('repeated page');
      seen.add(pageToken);
    } while (pageToken);
    modelAvailable = models.some(model => model.name === `models/${env.GEMINI_MODEL}`);
    report('Gemini configured model exists', modelAvailable);
    if (!modelAvailable) {
      console.log('INFO Available Gemini Flash/Lite model IDs:');
      for (const model of models.filter(m => /^models\/gemini-[a-z0-9.-]*(flash|lite)[a-z0-9.-]*$/.test(m.name))) console.log(`  ${model.name.slice(7)}`);
    }
  } catch (error) { report('Gemini model listing', false, errorCode(error)); }
} else report('Gemini model listing', false, 'configuration missing');

if (modelAvailable) {
  const model = google(env.GEMINI_MODEL);
  const settings = { model, maxRetries: 0, maxOutputTokens: 256 };
  try {
    const result = await generateText({ ...settings, prompt: 'Reply with just the word OK.', abortSignal: AbortSignal.timeout(30000) });
    report('Gemini text generation', Boolean(result.text?.trim()));
  } catch (error) { report('Gemini text generation', false, errorCode(error)); }
  try {
    let executed = false;
    const result = await generateText({ ...settings,
      prompt: 'Call the check tool with value 7. Do not respond with prose.',
      toolChoice: { type: 'tool', toolName: 'check' },
      tools: { check: tool({ description: 'Verify the numeric test value', inputSchema: z.object({ value: z.number() }), execute: async ({ value }) => { executed = value === 7; return { ok: executed }; } }) },
      stopWhen: isStepCount(1), abortSignal: AbortSignal.timeout(30000),
    });
    report('Gemini Zod tool calling and execution', executed && result.toolCalls.some(call => call.toolName === 'check'));
  } catch (error) { report('Gemini Zod tool calling and execution', false, errorCode(error)); }
} else console.log('SKIP Gemini text generation and tool calling — model not verified');
console.log(failures ? `\n${failures} check(s) failed.` : '\nAll automatable environment checks passed.');
process.exitCode = failures ? 1 : 0;
