# Sketcher

An AI-native software design workspace for editable architecture diagrams, database schemas, and technical documentation.

## Current milestone

Phases 0–2: environment validation, animated marketing page, authentication and file/project dashboard. The landing page uses deterministic local data; it does not call Gemini. The workspace editor, public rendering/export and the AI chat agent are planned for the next phases.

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

Register `http://localhost:3000/api/auth/callback/google` as an authorized Google OAuth redirect URI and `http://localhost:3000` as a JavaScript origin. Google sign-in requires manual verification. Email/password accounts are enabled without email verification because no transactional email provider is configured. Password reset is not yet available. Google and password accounts are not automatically linked.

```sh
npm run verify:env       # MongoDB ping/write/delete, Gemini model list, text, tool call
npm run test:rate-limit  # concurrent MongoDB limiter test; no Gemini calls
npm run dev
```

Open http://localhost:3000. Use the theme toggle and example selector, pause/replay the product demonstrations, and scroll to the animated feature previews. For production, run `npm run build` followed by `npm run start`.

## Test authentication and file management

With the app running at the configured `BETTER_AUTH_URL`:

```sh
npm run test:phase2
```

The integration test uses the configured MongoDB and two randomly named temporary accounts, checks authentication, ownership, project/file CRUD, trash, duplicates, validation and public link revocation, then removes its own test data. It does not call Gemini or Google OAuth.

Manual checks:

1. Sign up at `/signup` using email and password, sign out, then log in at `/login`.
2. Use Google sign-in with a different email to verify the OAuth callback.
3. Create, rename and delete projects; files are moved to the root when their project is deleted.
4. Create files, rename, duplicate, move them between projects, share or disable a link, trash, restore and permanently delete. Opening a file shows a protected placeholder until Phase 3.

## Architecture

Next.js App Router, shadcn/ui with the original semantic theme tokens, React Flow, Motion, Vercel AI SDK, Gemini, Better Auth and MongoDB. File and project API routes validate inputs with Zod and scope all private operations to the authenticated owner. Public shares expose only rendering fields and use random 192-bit identifiers. The planned agent uses the shared Gemini provider factory in `src/lib/ai/gemini.js` to limit all provider requests (including multi-step calls or retry attempts) across processes. This is a rolling limit rather than a per-user browser counter.
