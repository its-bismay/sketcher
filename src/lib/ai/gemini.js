import { createGoogle } from '@ai-sdk/google';
import { rateLimitedGeminiFetch } from './rate-limit.mjs';

// Server only: share this provider factory across all Gemini agent turns.
export function createSketcherGemini(db) {
  const provider = createGoogle({
    apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    fetch: rateLimitedGeminiFetch(db.collection('rate_limits')),
  });
  return provider(process.env.GEMINI_MODEL);
}
