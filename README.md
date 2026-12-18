# Sketcher

An AI-native software design workspace for editable architecture diagrams, database schemas, and technical documentation.

## Current milestone

Phases 0–5: environment validation, animated marketing page, authentication, file/project dashboard, interactive workspace, AI diagram/document agent and final application polish. The landing page uses deterministic local data; it does not call Gemini.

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
| `AI_CREDITS_PER_MONTH` | Per-user monthly prompt budget, default 30 |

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

The integration test uses the configured MongoDB and two randomly named temporary accounts, checks authentication, ownership, project/file CRUD, trash, duplicates, validation and public link revocation, and diagram/document persistence, then removes its own test data. It does not call Gemini or Google OAuth.

Manual checks:

1. Sign up at `/signup` using email and password, sign out, then log in at `/login`.
2. Use Google sign-in with a different email to verify the OAuth callback.
3. Create, rename and delete projects; files are moved to the root when their project is deleted.
4. Create files, rename, duplicate, move them between projects, share or disable a link, trash, restore and permanently delete. Open a file to edit its canvas and document.

## Workspace

- **Document / Both / Canvas** modes with resizable panes and light/dark theme.
- BlockNote rich-text editor and React Flow diagram editor. Add tables, columns, FK relationships, technology icons, shapes, frames, text, notes and generic edges.
- Canvas tools include selection, duplicate, copy/paste, delete, session-local undo/redo, grouping, snap-to-grid, minimap and **Auto layout** (labeled at the top of the canvas). Curved database connections use matching socket colors; hover a wire or column to isolate and identify its endpoints. Wires use independent cubic tangents and diagonal obstacle detours rather than a right-angle grid. Auto layout leaves clearance between cards. Overlapping cards can still prevent an unobstructed route; move them apart or use Auto layout.
- Changes are debounced and saved to MongoDB. The save indicator reports progress and errors; failed saves also show a Sonner notification with a Retry action.
- Share links can be enabled, revoked or regenerated. Viewers can pan, zoom, switch modes and export without editing.
- Export PNG, SVG, canvas JSON, Markdown, or PDF (document, canvas, or both).

```sh
npm run test:canvas
npm run test:wires
npm run test:polish
npm run lint
npm run build
```

Manual workspace checks:

1. Open a new file, select Both mode, enter document text and create two tables using B.
2. Mark a column as FK and pick a referenced table/column. Check that the edge appears and is removed if the reference is removed.
3. Search for a technology using I, place it, connect nodes, and test undo/redo and auto-layout.
4. Wait for Saved, reload, and verify that the document, canvas and viewport persist.
5. Enable sharing, open the URL in a signed-out session, verify edits are disabled, and test link revocation.
6. Export each format and check PDF layout and relation markers in both themes.

Export trade-offs: PDF document text is generated with jsPDF, with basic formatting and pagination; the diagram is rasterized to preserve custom nodes. Rich inline styling, embedded media and non-Latin fonts are not fully reproduced. SVG exports use HTML foreign objects, which some vector editors do not support. Undo/redo is session-local and resets when the canvas is remounted. This version uses generic glyphs for a few brands absent from the installed icon library.

## AI agent

Open the agent panel inside a file. Ask for a database schema, a system architecture, an editable design document, or a modification to an existing design. Tool cards show execution status, and successful tool changes stream directly into the workspace after MongoDB persists them. Chat history is private to the authenticated file owner. The attach control accepts small text/code files (up to three, 24 KB each); it does not upload PDFs or images.

One credit is consumed per accepted prompt, including a stopped or failed provider generation. Credits reset each UTC calendar month. There is also a per-user 10-prompt/minute rolling API limit. The shared Gemini rolling limit is separate: every upstream model request, including multi-step tool calls and retries, counts toward the same 10/minute ceiling. One transient retry and at most eight model steps are allowed per turn; interrupted generations preserve completed changes. The agent never overwrites a file changed by another session during generation. Manual edits are temporarily disabled while the agent works.

```sh
npm run test:agent            # deterministic tool and relationship tests
npm run test:rate-limit       # concurrent MongoDB rate-limit checks
npm run test:phase4           # API authentication, chat ownership and credits
npm run test:phase4 -- --live # optional real Gemini generation; consumes provider quota
```

The current file context is bounded and very large graphs or documents may require more focused prompts. Agent-generated Markdown is converted into native BlockNote blocks server-side, with images and raw HTML omitted.

## Architecture

Next.js App Router, shadcn/ui with the original semantic theme tokens, React Flow, Motion, Vercel AI SDK, Gemini, Better Auth and MongoDB. File and project API routes validate inputs with Zod and scope all private operations to the authenticated owner. Public shares expose only rendering fields and use random 192-bit identifiers. The agent uses the shared Gemini provider factory in `src/lib/ai/gemini.js` to limit all provider requests (including multi-step calls or retry attempts) across processes. This is a rolling limit rather than a per-user browser counter.


## Source structure

```text
src/app/          Pages and authenticated/public API routes
src/components/   Marketing, dashboard, workspace, canvas and shared UI
src/content/      Demo scenarios and technology icons
src/hooks/        Autosave and measured canvas sizing
src/lib/          Authentication, database, AI tools, routing and exports
scripts/          Environment checks and deterministic / HTTP tests
public/           Sketcher branding assets
```

The final polish includes theme-aware branding, dashboard loading placeholders, agent and export progress, retryable save notifications, a not-found page and error recovery. The canvas is mounted only after a nonzero parent measurement; the mobile viewport uses `interactive-widget=resizes-content`. Document URLs are restricted to safe protocols; text and diagram labels remain escaped text.
