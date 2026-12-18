# Sketcher

An AI-native software design workspace for editable architecture diagrams, database schemas, and technical documentation.

## Current milestone

Phases 0 and 1: environment validation and animated marketing page. The landing page previews the intended document/canvas/chat workspace using deterministic local data; it does not call Gemini. Authentication, dashboard and the interactive workspace follow in later phases.

## Local setup

Use Node.js 24 and npm.

```sh
npm ci
cp .env.example .env
openssl rand -base64 32
```

Populate `.env` with the values below. Never commit it.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | App URL, defaults to `http://localhost:3000` |
| `MONGODB_URI` | MongoDB connection URI |
| `MONGODB_DB` | Database name, defaults to `sketcher` |
| `BETTER_AUTH_SECRET` | Random secret, at least 32 characters |
| `BETTER_AUTH_URL` | Authentication base URL |
| `GOOGLE_CLIENT_ID` | Google OAuth web client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth web client secret |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini API key |
| `GEMINI_MODEL` | Configured Gemini model |
| `GEMINI_REQUESTS_PER_MINUTE` | Global rolling provider request limit, maximum 10 |

Register `http://localhost:3000/api/auth/callback/google` as an authorized Google OAuth redirect URI and `http://localhost:3000` as a JavaScript origin. Actual login is tested in Phase 2.

```sh
npm run verify:env       # MongoDB ping/write/delete, Gemini model list, text, tool call
npm run test:rate-limit  # concurrent MongoDB limiter test; no Gemini calls
npm run dev
```

Open http://localhost:3000. Use the theme toggle and example selector, pause/replay the product demonstrations, and scroll to the animated feature previews. For production, run `npm run build` followed by `npm run start`.

## Architecture

Next.js App Router, shadcn/ui with the original semantic theme tokens, React Flow, Motion, Vercel AI SDK, Gemini and MongoDB. The planned agent uses the shared Gemini provider factory in `src/lib/ai/gemini.js` to limit all provider requests (including multi-step calls or retry attempts) across processes. This is a rolling limit rather than a per-user browser counter.
