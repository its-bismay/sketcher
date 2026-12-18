# Coding Agent Prompt: Eraser-style AI Diagram + Docs App

Paste everything below the line into your coding agent.

---

# ROLE

You are a senior full-stack engineer. Build a complete web application inspired by **app.eraser.io**: an AI-native workspace where a user chats with an agent, and the agent writes a document and draws diagrams on a canvas. **There are no realtime or collaboration features** (no websockets, no presence, no live cursors, no multiplayer). Everything is saved through normal REST API calls.

Use the skills already installed in this project (Next.js, Vercel AI SDK, modern web guidance, shadcn). Read the relevant skill before touching each area. Where a library’s API may have changed, check its current docs rather than trusting memory.

# HARD CONSTRAINTS

1. **Stack:** Next.js (App Router) with **JavaScript only** (no TypeScript; use JSDoc for shapes), Tailwind CSS, shadcn/ui, Next.js route handlers as the API (src/`app/api/**/route.js`), MongoDB.
2. **Styling rule (important):** use **only the design tokens and schema already defined in src/`app/globals.css`** (semantic classes such as `bg-background`, `text-foreground`, `bg-card`, `border-border`, `text-muted-foreground`, `bg-primary`, `bg-accent`, `bg-muted`, `ring-ring`, `chart-1..5`, `sidebar-*`, radius tokens). Do **not** hardcode hex/rgb/hsl/oklch values, arbitrary color classes (`bg-[#...]`), or add new color variables. First read `globals.css` and write down which tokens exist. If a design needs a color that no token provides, pick the closest token and tell me; do not invent one. Light and dark mode must both work purely through the tokens.
3. **UI components:** use shadcn/ui components wherever one exists (Button, Input, Dialog, DropdownMenu, Tabs, ToggleGroup, Tooltip, Command, Sheet, ScrollArea, Skeleton, Sonner, Avatar, Badge, Card, Separator, Select, Switch, Popover, ContextMenu). Install them with the shadcn CLI as needed.
4. **Diagram canvas:** **React Flow (`@xyflow/react`)**, not Excalidraw.
5. **Document editor:** **BlockNote** (`@blocknote/core`, `@blocknote/react`, `@blocknote/shadcn` if it fits the tokens, otherwise the mantine-free default styled via tokens).
6. **AI:** **Vercel AI SDK** (`ai`, `@ai-sdk/react`, `@ai-sdk/google`) with zod-typed **tool calling**. LLM is **Gemini**, model ID read from env var `GEMINI_MODEL` (target value: `gemini-3.5-flash-lite`). Never hardcode the model ID in code.
7. **Auth:** Google login **and** email + password. Use **Better Auth** with its MongoDB adapter (or Auth.js v5 if you find Better Auth unsuitable; explain why). Passwords hashed, sessions in httpOnly cookies, all `/api/**` data routes and workspace pages protected.
8. **No realtime:** autosave is a debounced `PATCH` request. “Share” means a read-only public link that can be toggled on or off, nothing live.
9. Keep code clean: small components, feature folders, no dead code, no giant files. Use `zod` for validating every API request body.

# PHASE 0: ENVIRONMENT SETUP AND VERIFICATION (DO THIS FIRST, THEN STOP)

Do **not** write any application code until this phase passes.

1. Create `.env.example` (committed, no real values) and `.env` (git-ignored; confirm `.gitignore` covers it). Include at least:

```
# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# MongoDB
MONGODB_URI=
MONGODB_DB=

# Auth
BETTER_AUTH_SECRET=        # generate with: openssl rand -base64 32
BETTER_AUTH_URL=http://localhost:3000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# AI
GOOGLE_GENERATIVE_AI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

Add any other variable you discover you need, with a one-line comment each.

2. Create `scripts/verify-env.mjs` (run with `node --env-file=.env scripts/verify-env.mjs`, add it as `npm run verify:env`). It must check each item and print a clear PASS/FAIL line per check, exit non-zero on any failure, and never print secret values:
   - every required variable is present and non-empty;
   - **MongoDB:** connect, run `ping`, write and delete a temp document in a scratch collection;
   - **Gemini:** call the **models list endpoint** to confirm `GEMINI_MODEL` exists for this key, then make one tiny `generateText` call through `@ai-sdk/google` using that exact model and confirm a text response, then one call with a trivial zod tool to confirm tool calling works with this model;
   - **Google OAuth:** validate the client ID format, and confirm the redirect URI `${BETTER_AUTH_URL}/api/auth/callback/google` is the one I must register (print it so I can paste it in Google Cloud Console). A full login cannot be automated; say so, and tell me this gets tested manually in Phase 2;
   - `BETTER_AUTH_SECRET` is at least 32 characters.
3. **If `GEMINI_MODEL` does not exist for my key, do not silently swap models.** List the available Gemini flash/lite models and ask me which to use.
4. Tell me exactly which values I need to fill in and where to get each one (short bullet list), then **stop and wait**. When I say the keys are filled, run `npm run verify:env`, show me the results, fix anything failing, and only proceed to Phase 1 after every check passes.

# PHASE 1: DESIGN SYSTEM, LANDING PAGE, HERO ANIMATION

The UI must closely follow the Eraser look and feel. This matters a lot. I attached two reference screenshots; here is what they show.

## Reference A: Eraser home page hero

- Very calm, spacious page. Soft warm off-white background (use `bg-background`), generous vertical whitespace, centered layout.
- Giant headline in two lines with **tight negative letter-spacing** and heavy-ish weight. The first line is lighter gray (use `text-muted-foreground`), the second line is near-black (`text-foreground`). Our copy: **“AI-native” / “software design, drawn for you”** (you may refine wording, keep the two-line rhythm).
- Beneath it, a centered sentence with **inline pill chips**, each chip being a rounded-md tinted background with a small icon and a darker label, for example: `[box icon] Architecture diagrams`, `[table icon] database schemas`, `[file icon] docs`, `[bot icon] agents`, followed by muted text such as “drawn from a single prompt.” Tint each chip with a different `chart-*` token at low opacity (for example `bg-chart-1/15 text-foreground`) and icon colored with the same token.
- Two CTA buttons centered: a solid dark primary (`Button` default, “Get started free”) and an outlined one (`Button variant=outline`, “See how it works”). Rounded-lg, comfortable height.
- Below the CTAs, a **large rounded “app window”** (rounded-2xl, 1px `border-border`, soft large shadow, `bg-card`) that looks like a real browser/app frame and is partly cropped by the fold, containing the animated product demo.

## Reference B: Eraser workspace (dark theme shown)

- Top bar: logo and editable file name with a `...` menu on the left; centered **segmented control `Document | Both | Canvas`** (shadcn ToggleGroup or Tabs); on the right a `⌘ K` button, `Share` button with link icon, comments icon, and a panel toggle.
- **Left pane:** document editor with a big title (“Untitled File”), placeholder text, a `Generate document ⌘J` ghost button centered, and a **floating formatting toolbar** at the bottom-left (insert, text style dropdown, bullet list, numbered list, checklist, code, etc.).
- **Center pane:** canvas with a **floating vertical toolbar** on the left edge (rounded card, icon-only buttons with a tiny shortcut letter in the corner): Add (`/`), AI (`⌘J`), then Select (V), Rectangle (R), Ellipse (O), Arrow (A), Line (L), Draw (D), Text (T), Icon search (I), then a separate group with Frame (F) and Comment (C). Zoom control `100% ▾` in the top right, a `?` help button bottom right.
- **Right pane:** AI chat panel titled “New chat” with icon buttons (new chat, history, expand, close), a large empty area, a **usage bar** with text “2 of 3 AI credits. / Upgrade” above the input, and a multiline input (“Ask for a diagram, a document, or a change to this file.”) with a `+` attach button and a circular/rounded send button at the bottom.
- Panes are separated by thin `border-border` lines. Everything is flat, minimal, with small radii and subtle borders.

## Design system work

1. Read `globals.css`, then build a small shared layer: src/`components/layout/*`, a `Logo` component, a `SectionContainer`, a `Chip` (the tinted pill with icon), and a `WindowFrame` (the app-window container with traffic-light dots optional, rounded border, shadow). Use font setup already in the project; if a sans font is defined in the tokens use it with `tracking-tighter` / `tracking-tight` on headings.
2. Landing page (`/`): sticky minimal navbar (logo, Product, Pricing, Docs, Log in, `Get started` button), the hero described above, then below the demo a short feature strip (3 to 4 items: AI diagrams, Database schemas, Tech icon library, Docs next to diagrams), a simple closing CTA, and footer. Keep it restrained like Eraser; no gradients unless built from tokens.
3. Must be responsive and pass keyboard and screen-reader basics (labels, focus rings, `aria-live` for the animated demo’s text where sensible).

## Hero demo animation (the “window” under the hero)

Inside `WindowFrame`, render a **faithful miniature of the real workspace (Reference B)** using the same visual language: top bar with `Document | Both | Canvas`, left doc pane, center canvas, right chat panel. It plays a **looping scripted animation, with no real API calls**, built with `motion` (Framer Motion) plus React state. Respect `prefers-reduced-motion` (show the final frame statically). Pause when the window is off-screen (IntersectionObserver).

Timeline (about 14 to 16 seconds, then fade and loop, and rotate through 2 or 3 different prompts):

1. **0.0 s:** empty workspace, cursor blinking in the chat input.
2. **0.5 to 3 s:** the prompt types itself into the chat input, character by character, for example: *“Design the backend for a food delivery app with users, restaurants, orders and payments. Use Postgres and Redis.”* Then the send button presses, and the message appears as a user bubble.
3. **3 to 4 s:** assistant bubble appears with a streaming “Thinking” shimmer, then **tool-call chips** show up one by one with a spinner turning into a check, e.g. `create_table users`, `create_table orders`, `add_icon postgres`, `connect_tables`, `write_document`. These chips are the same component the real chat uses.
4. **4 to 11 s (canvas):** React Flow nodes **pop in** one at a time with a spring scale and fade: database table nodes (with PK/FK badges and column rows), tech-icon nodes (Postgres, Redis, a queue, a payment service icon), then **edges draw themselves** (animated stroke-dashoffset) from FK columns to PK columns with crow’s-foot markers, followed by labels. The canvas gently auto-fits the viewport.
5. **6 to 13 s (document, in parallel):** the left doc pane streams in a title, headings, short paragraphs, and a bullet list describing the architecture, with a text-caret effect.
6. **13 to 15 s:** final hold, a subtle “Done” state and an AI-credit bar tick, then crossfade to the next prompt.

Implementation notes: define the script as a plain data array of timed steps (`{ at, type, payload }`) driven by one `useDemoTimeline` hook so it is easy to edit; render the canvas with the real node components from Phase 3 in a **read-only, non-interactive** React Flow instance so the demo and the product share the same visuals. Do not use hardcoded colors; the diagram uses tokens only.

# PHASE 2: AUTH, DASHBOARD, PROJECTS

- Pages: `/login`, `/signup`, `/dashboard`, `/w/[fileId]` (workspace), `/s/[shareId]` (read-only shared view).
- Auth: Google OAuth and email + password (sign up, log in, log out). Auth forms use shadcn Form pieces, inline validation messages, loading states, and Sonner toasts for errors. Add a basic forgot-password placeholder only if email sending is configured; otherwise leave it out and mention it.
- Dashboard (Eraser-like): left sidebar (workspace switcher placeholder, Files, Shared, Trash, user menu), main area with a header, **New file** button, search input, grid/list toggle, and file cards with title, last edited time, and a small thumbnail placeholder. Context menu per file: Rename, Duplicate, Move to trash, Delete forever, Copy share link.
- **Projects:** a project is a folder-like container of files. Support create, rename, delete project, and creating files inside a project or at the root. Keep it simple.
- Pause here and have me **manually test Google login and email login** in the browser. Do not continue until I confirm.

## Data model (MongoDB)

```js
// users, accounts, sessions: managed by the auth library's adapter
projects: { _id, ownerId, name, createdAt, updatedAt }
files: {
  _id, ownerId, projectId|null, title,
  document: <BlockNote blocks JSON>,
  canvas: { nodes: [], edges: [], viewport: {x,y,zoom} },
  layoutMode: 'document' | 'both' | 'canvas',
  share: { enabled: boolean, shareId: string|null },
  trashedAt: Date|null, createdAt, updatedAt
}
chats: { _id, fileId, ownerId, title, messages: <AI SDK UIMessage[]>, createdAt, updatedAt }
usage: { _id, ownerId, period, aiCreditsUsed, aiCreditsLimit }
```

Create indexes (`ownerId`, `projectId`, `shareId` unique sparse, `fileId`). Put DB access in src/`lib/db/*` with a cached MongoClient for Next dev hot reload. Every query must scope by the authenticated `ownerId`.

## REST API (route handlers)

```
GET/POST        /api/projects            PATCH/DELETE /api/projects/[id]
GET/POST        /api/files               GET/PATCH/DELETE /api/files/[id]
POST            /api/files/[id]/duplicate
POST            /api/files/[id]/share    (toggle, returns shareId)
GET             /api/shared/[shareId]    (public, read-only)
GET/POST        /api/files/[id]/chats    GET/DELETE /api/chats/[id]
POST            /api/chat                (streams the AI agent)
GET             /api/usage
```

Return consistent JSON errors with proper status codes. Autosave: debounce 800 ms, send only changed fields, show a small “Saving… / Saved” indicator in the top bar, and save on `beforeunload` / route change.

# PHASE 3: WORKSPACE (CANVAS + DOCUMENT)

Build `/w/[fileId]` to match Reference B, using the same components the landing demo uses.

- **Top bar** with editable title, `...` menu, `Document | Both | Canvas` toggle (persist `layoutMode`), `⌘K` command palette (shadcn Command: new file, toggle layout, toggle chat, search icons, export), Share popover (enable link, copy link, regenerate, disable), an Export dropdown (PNG, SVG, JSON, Markdown, PDF), and chat panel toggle.
- **Resizable panes** (shadcn Resizable): document left, canvas center, chat right, collapsible.
- **Document pane:** BlockNote editor styled with tokens, floating formatting toolbar bottom-left like Eraser, `Generate document ⌘J` ghost button when empty. Provide a helper that converts Markdown to BlockNote blocks so the agent can write documents.
- **Canvas pane (React Flow):** dot or line background via the `Background` component using token colors, `Controls`, `MiniMap` (toggleable), zoom dropdown, snap-to-grid, multi-select, delete, copy/paste, undo/redo (own history stack of node and edge snapshots), keyboard shortcuts matching the toolbar letters, and **fit view**.
- **Floating vertical toolbar** exactly in the Eraser style (icon buttons with tiny shortcut letters, tooltips): Select (V), Rectangle (R), Ellipse (O), Diamond, Arrow (A), Line (L), Text (T), Sticky note, **Table (B)**, **Icon search (I)**, Frame/Group (F). Click-to-place and drag-to-draw behavior.
- **Export:** PNG, SVG, JSON and PDF of the canvas (use `html-to-image` or similar), Markdown and PDF of the document, plus a combined document-and-canvas PDF. Full spec in “Sharing and PDF export” below.

## Custom node types

1. **`dbTable` node (the core feature).** A Blender-node-like card: colored header strip (token-based) with editable table name and a collapse chevron; body of **column rows**, each with: inline editable name, type selector (text, int, bigint, float, decimal, boolean, date, timestamp, uuid, json, enum, custom), toggles/badges for **PK** and **FK**, optional NOT NULL / UNIQUE, and a delete button. “Add column” button at the bottom. **Each column row has its own left and right `Handle`** (id like `col-<columnId>-l|r`) so edges attach to specific columns. When a column is marked FK, a small dropdown lets the user pick the referenced table and column, which **auto-creates the relation edge**. Rows reorder via drag. Node data shape:

```js
{ name, color?, columns: [{ id, name, type, pk, fk, notNull, unique, ref?: { tableId, columnId } }] }
```

2. **`dbRelation` edge:** custom edge connecting column handles, with cardinality markers (1:1, 1:N, N:M using crow’s-foot SVG markers), editable label, smooth-step path, and a selection style. Changing or deleting the FK updates or removes the edge, and deleting a table removes dependent FK refs.
3. **`iconNode`:** a tech icon (SVG) with an editable label underneath, resizable.
4. **`shapeNode`:** rectangle, ellipse, diamond with editable text, fill chosen from token palette (`chart-1..5`, `muted`, `card`), border style options.
5. **`textNode`, `stickyNode`, `groupNode`/frame** (use React Flow sub-flows with `parentId`).
6. Generic **edge styles** for plain arrows and lines: solid/dashed, arrowheads, label.
7. A right-side **properties popover/inspector** for the selected element (colors from tokens, font size, border, arrowheads).

## Icon library

Build an icon registry from `simple-icons` and/or `devicon` (inline SVG, no network fetches at runtime). Curate a software-engineering set grouped by category: Databases (MongoDB, PostgreSQL, MySQL, Redis, SQLite, DynamoDB, Cassandra, Elasticsearch, Neo4j, Supabase, Firebase), Backend and runtimes (Node.js, Express, NestJS, Django, FastAPI, Spring, Go, Rust, .NET), Frontend (React, Next.js, Vue, Angular, Svelte, Tailwind), Cloud and infra (AWS, GCP, Azure, Vercel, Cloudflare, Docker, Kubernetes, Terraform, Nginx), Messaging and streaming (Kafka, RabbitMQ, SQS, NATS), Auth and payments (Auth0, Stripe, OAuth), DevOps and monitoring (GitHub, GitLab, Jenkins, Grafana, Prometheus, Datadog, Sentry), plus generic architecture glyphs (server, client, API, queue, cache, load balancer, CDN, user, mobile, browser, database, function) from lucide. Provide each with `{ id, label, category, keywords[], svg or component }`. UI: a searchable popover/dialog (shadcn Command) opened by the `I` tool, with categories, grid results, click or drag to place. Brand icons render in single-color `currentColor` by default so they respect tokens in both themes (allow an optional original brand color only if it can be done without hardcoding values in our code, otherwise skip).

## Layout helper

Add src/`lib/canvas/autoLayout.js` using `dagre` or `elkjs` to arrange nodes left-to-right or top-to-bottom, taking table node heights into account. Exposed as a toolbar button and as an agent tool.

# SHARING AND PDF EXPORT (BUILD WITH PHASE 3)

Both features are part of the workspace and must work without any realtime infrastructure.

## Share link (read-only, no realtime)

- Share popover in the top bar (shadcn Popover): a `Switch` for “Anyone with the link can view”, a read-only input with the URL `${NEXT_PUBLIC_APP_URL}/s/<shareId>`, a **Copy link** button (with a toast on success), a **Regenerate link** action (invalidates the old URL), and a clear “Link is off” state. Turning sharing off sets `share.enabled=false` and the public route returns 404.
- `shareId` is a random, unguessable string (at least 22 URL-safe characters, for example from `nanoid`), stored with a unique sparse index. Never use the Mongo `_id` in public URLs.
- `/s/[shareId]` is a **public, no-login, read-only** page: top bar with the file title and a “Made with \<app name>” link, the same `Document | Both | Canvas` toggle, the document rendered with BlockNote in `editable={false}`, and the React Flow canvas with `nodesDraggable={false}`, `nodesConnectable={false}`, `elementsSelectable={false}`, pan and zoom still enabled. No chat panel, no toolbar, no editing UI.
- The shared view also has an **Export** dropdown (PDF, PNG, SVG) so viewers can download without an account.
- `GET /api/shared/[shareId]` returns only the fields needed to render (title, document, canvas), never `ownerId` or other private data. Add `robots: noindex` metadata to shared pages, and fetch with `no-store` so toggling sharing off takes effect immediately.
- Dashboard file cards show a small “Shared” badge when a link is active.

## PDF export

Export is client-side (no server rendering required), available from the workspace Export dropdown, the `⌘K` palette, and the shared view.

- **Export dialog** (shadcn Dialog) with: **Scope** (Canvas only, Document only, Document + Canvas), **Page size** (A4, Letter, or “Fit to diagram” for canvas-only), **Orientation** (auto, portrait, landscape), toggles for title header, page numbers, and export date, and a filename input defaulting to the file title. A progress state and a success or error toast.
- **Canvas to PDF:** compute bounds with React Flow’s `getNodesBounds` and `getViewportForBounds`, hide `Controls`, `MiniMap` and selection UI, rasterize the viewport to a high-resolution image (`html-to-image`, pixel ratio 2 to 3, capped so very large diagrams do not crash the browser), and place it on a page sized to the diagram or scaled to fit the chosen paper with margins. A large diagram may be tiled across multiple pages only if “Fit to diagram” is not chosen. Prefer **SVG-to-PDF** (`svg2pdf.js` with `jsPDF`) where it keeps text selectable and sharp; fall back to the image approach when it cannot render a node type correctly. Verify that table nodes, icon nodes, and relation edges with crow’s-foot markers appear correctly.
- **Document to PDF:** render the BlockNote blocks to print-friendly HTML (`blocksToFullHTML` or similar) and produce a PDF with **selectable text**, proper headings, lists, code blocks, page breaks and margins. Evaluate `@blocknote/xl-pdf-exporter` (with `@react-pdf/renderer`) first, **but check its license before using it** (the `xl-*` packages are dual-licensed GPL-3.0 or commercial) and tell me what you found; if it does not fit, use `jsPDF` + HTML rendering, or a print stylesheet route.
- **Document + Canvas:** one PDF, document pages first, then the diagram on its own page(s) with a heading.
- **Always export with the light theme**, regardless of the current app theme, by rendering into an offscreen container that forces the light token set (use the existing light tokens from `globals.css`, no new colors). Fonts must be embedded or fall back cleanly.
- Keep export logic in src/`lib/export/` (`canvasToImage.js`, `documentToPdf.js`, `buildPdf.js`) with small pure helpers, and reuse it for PNG and SVG export.
- **Done when:** a file with several tables, icons, relations, a long document with headings, lists and code, exports as a clean, correctly paginated PDF from both the workspace and a shared link, in both light and dark app themes.

# PHASE 4: AI AGENT (VERCEL AI SDK + GEMINI + TOOL CALLING)

Follow the installed Vercel AI SDK skill for the current API (message format, `streamText`, `convertToModelMessages`, `useChat`, tool definitions, multi-step control). Use `@ai-sdk/google` with `google(process.env.GEMINI_MODEL)`.

## Chat UI (right panel, matching Reference B)

Header “New chat” with new chat, history (list of saved chats in a Popover/Sheet), expand, close. Message list with user bubbles and assistant messages containing **markdown text and tool-call cards** (collapsible chip per tool call showing name, a spinner while running, check when done, error state). Input area as in the screenshot (multiline, `+` attach, send, Enter to send, Shift+Enter newline), a stop-generation button while streaming, **usage bar** (“X of Y AI credits”) fed by `/api/usage`, and empty state with 3 or 4 clickable example prompts. Persist chats to MongoDB after each completed response.

## Server route

Limit Gemini provider requests to 10 per rolling minute across the app (including multi-step agent calls and retries, not just browser chat submissions). Enforce this server-side with an atomic shared MongoDB-backed limiter; provide retry feedback on exhaustion. Read the limit from `GEMINI_REQUESTS_PER_MINUTE`, default 10. Marketing demos never call Gemini.

`POST /api/chat` authenticates the user, checks and decrements AI credits (default limit configurable via env), loads the current file context, and calls `streamText` with:

- a **system prompt** that explains the canvas model (node types, how to size and position, that tables must have PK columns, FK refs create edges, prefer a tidy left-to-right layout, always call `auto_layout` at the end, reuse existing node ids when editing), and tells it to write the document with `write_document` when asked or when an explanation adds value;
- a compact **summary of the current canvas and document** (node ids, types, names, edge pairs) so it can edit instead of redrawing;
- `stopWhen` / max steps so it can chain many tool calls in one turn.

## Tools (zod schemas, descriptive docs for each field)

Decide per tool whether it executes on the server (pure data change returned as an operation) or on the client (applies to the React Flow store). A clean pattern: **tools return validated canvas operations, and the client applies them via a single `applyCanvasOps(ops)` reducer** that also pushes to undo history and triggers autosave. Implement at least:

| Tool | Purpose |
| --- | --- |
| `create_table` | name, optional position, columns `[{name,type,pk,fk,notNull,unique}]` |
| `update_table` | rename, add/remove/modify columns by id or name |
| `create_relation` | from table.column to table.column, cardinality, label |
| `add_icon` | icon id from registry (validate against registry, return suggestions if not found), label, position |
| `add_shape` | rectangle, ellipse, diamond, with text and color token |
| `add_text` / `add_note` | text and sticky notes |
| `connect_nodes` | generic arrow/line between any two nodes with label and style |
| `group_nodes` | wrap nodes in a labeled frame |
| `move_nodes` / `delete_elements` / `clear_canvas` | editing |
| `auto_layout` | run layout, direction param |
| `read_canvas` | returns current canvas summary on demand |
| `write_document` | replace or append to the document from Markdown (converted to BlockNote blocks) |
| `search_icons` | find icon ids by keyword |

All positions optional (the layout tool fixes it). Validate references (unknown node ids, duplicate names) and return helpful error messages the model can recover from. Never let a tool throw an unhandled error.

## Behavior goals

From a single prompt like “design a schema for an e-commerce app and show the infra around it”, the agent should create the tables with PK/FK, relations, icons for infra pieces (e.g. MongoDB, Redis, Stripe, Kafka), group and label them, auto-layout, and write a short architecture document. It must also be able to edit existing diagrams (“add a reviews table linked to products”) without redrawing everything.

# PHASE 5: POLISH

- Loading skeletons, empty states, error boundaries, 404 and not-found pages, Sonner toasts, optimistic UI where safe.
- Keyboard accessibility for toolbar, dialogs and menus; visible focus rings from tokens.
- Dark and light mode toggle (next-themes), verified on landing, dashboard, workspace.
- Security pass: rate-limit `/api/chat` and auth routes, validate ownership on every route, sanitize document and label content, no secrets on the client, `NEXT_PUBLIC_` used only where required.
- README with setup steps, env variable table, scripts (`dev`, `build`, `verify:env`), architecture overview, and folder structure.
- Run lint and a production build; fix all errors and warnings.

# SUGGESTED FOLDER STRUCTURE

This project uses the **`src/` directory**. All application code lives under `src/`; every path in this prompt that starts with `app/`, `components/`, `lib/`, `hooks/` or `content/` means `src/app/`, `src/components/`, and so on. Use the `@/*` import alias mapped to `./src/*` (confirm in `jsconfig.json`). Put the auth/route-protection middleware at `src/middleware.js` (or `src/proxy.js` if the installed Next.js version uses that name). `scripts/`, `.env`, `.env.example` and config files stay in the project root. Do not create top-level `app/` or `components/` folders.

```
src/
  app/
    (marketing)/page.js
    (auth)/login, signup
    (app)/dashboard, w/[fileId]
    s/[shareId]
    api/...
    globals.css
  components/
    ui/                 # shadcn
    marketing/          # hero, chips, window frame, demo
    workspace/          # topbar, panes, toolbar, chat, inspector
    canvas/nodes, edges # dbTable, iconNode, shapeNode, relation edge
  content/icons/        # icon registry
  lib/
    db/ ai/ auth/ canvas/ (applyOps, autoLayout, history) export/ utils/
  hooks/
  middleware.js
scripts/verify-env.mjs  # project root
```

# WORKING RULES

- Work **phase by phase**. At the end of each phase: summarize what was built, list how I can test it, run the app or build, and **wait for my approval** before starting the next phase (Phase 0 and Phase 2 have mandatory stops as described).
- Before each phase, state your short plan, then execute. Prefer verifying by running things over assuming they work.
- Never commit or print secrets. Never edit `.env.example` to contain real values.
- If something in this prompt conflicts with current library behavior, pick the safest working option, explain it in one or two sentences, and continue.
- If you need to deviate from the token-only styling rule, **ask me first**.
- Ask me only when truly blocked; otherwise make a reasonable decision and note it.

# DEFINITION OF DONE

- Landing page visually matches the Eraser reference (spacing, giant two-tone headline, tinted chips, two CTAs, rounded app window) and the looping demo window convincingly shows prompt typing, tool-call chips, tables and icons appearing, edges drawing, and the document streaming in.
- Google and email/password login work; projects and files can be created, renamed, duplicated, trashed, shared by read-only link, and exported as PNG, SVG, JSON, Markdown and PDF.
- Workspace supports Document, Both and Canvas modes, with the Eraser-style toolbar, DB table nodes with PK/FK and per-column relations, the searchable software icon library, plain shapes, arrows, text, autosave, and export.
- The AI agent, powered by Gemini through the Vercel AI SDK, builds and edits tables, relations, icons, shapes and the document through tool calls, with chats persisted and credits tracked.
- Only `globals.css` tokens are used for styling; lint and build pass; README is complete.

**Begin with Phase 0 now: create `.env` and `.env.example` plus `scripts/verify-env.mjs`, tell me what to fill in, and wait.**
