<p align="center">
  <img src="public/sketcher-logo.png" alt="Sketcher logo" width="112" />
</p>

<h1 align="center">Sketcher</h1>

<p align="center">
  AI-powered architecture diagrams, database schemas, and editable technical documentation in one workspace.
</p>

Sketcher turns natural language prompts into editable software designs. Describe a backend, database, or distributed system and an AI agent creates the corresponding diagram using native canvas elements, documents its design decisions, and lets you refine the result manually or through follow-up prompts.

Unlike generating a static image, Sketcher preserves the structure of the design: database columns, foreign keys, nodes, edges, and document blocks remain editable and are saved together.

[Features](#features) · [Architecture](#architecture) · [Setup](#local-setup) · [Usage](#usage) · [API](#api-reference) · [Deployment](#deployment-on-vercel) · [Tests](#tests-and-results)

## Features

| Area | Capabilities |
| --- | --- |
| AI design agent | Gemini-powered generation and modification of diagrams and documents, streaming tool results, persistent chat history, and text/code attachments |
| Database modeling | Editable tables and columns, data types, primary keys, foreign keys, not-null and unique constraints, and column-level relationships |
| Architecture canvas | 65 technology and generic icons, shapes, notes, text, groups, generic connections, zoom, pan, minimap, selection, copy/paste, and undo/redo |
| Wire routing | Smooth Bézier connections, matching socket colors, hover-to-trace endpoints, obstacle-aware detours, and automatic graph layout |
| Documentation | BlockNote rich-text editing with headings, lists, checklists, code blocks, and AI-generated editable Markdown |
| Workspace | Document, Canvas, and Both modes, resizable panels, automatic saving, retryable save errors, and light/dark theme |
| File management | Projects, search, grid/list views, renaming, duplication, moving, trash, restoration, and permanent deletion |
| Authentication | Email/password and Google OAuth through Better Auth; session-aware navigation |
| Sharing | Revocable, regenerable read-only public links |
| Export | PNG, SVG, canvas JSON, Markdown, and PDF containing the document, diagram, or both |
| Landing page | Animated product examples with pause/replay controls; no live AI requests are required for these demonstrations |

## Technology stack

| Layer | Technology |
| --- | --- |
| Application | Next.js 16.5.3 App Router, React 19.3.1, JavaScript |
| UI | Tailwind CSS 4, shadcn/ui, Base UI, Lucide, Sonner, Motion |
| Diagram editor | React Flow 13.1.0, Dagre layout, custom nodes and edges, Simple Icons |
| Document editor | BlockNote 0.58.0 |
| AI | Vercel AI SDK 7, Google Gemini, Zod-validated tools |
| Authentication | Better Auth 1.7.30, Google OAuth |
| Database | MongoDB 7.10.1 Node.js driver, MongoDB Atlas or a compatible local MongoDB deployment |
| Export | html-to-image, jsPDF |
| Deployment | Vercel, Node.js 24 |
| Testing | Node.js test runner, HTTP integration scripts, ESLint |

## Architecture

```mermaid
flowchart LR
    User["User"]
    UI["Next.js frontend"]
    Editor["React Flow + BlockNote"]
    API["Next.js API routes"]
    Auth["Better Auth"]
    Agent["AI SDK agent"]
    Tools["Validated design tools"]
    Limit["Shared rate limiter"]
    Gemini["Google Gemini"]
    DB[("MongoDB")]

    User --> UI
    UI --> Editor
    UI --> API
    API --> Auth
    Auth --> DB
    API --> DB
    API --> Agent
    Agent --> Limit
    Limit --> DB
    Limit --> Gemini
    Gemini --> Agent
    Agent --> Tools
    Tools --> DB
    Agent -->|"Stream committed changes"| UI
    Editor -->|"Debounced autosave"| API
```

Sketcher uses a full-stack Next.js application, so the frontend, authentication and backend API routes are deployed together. MongoDB stores users, sessions, projects, canvas state, document blocks, chats, and usage records. Gemini requests are made exclusively on the server.

### AI agent workflow

1. The user opens a file and submits a prompt, optionally attaching small text or code files.
2. The client saves pending manual edits before sending the request.
3. The server verifies the session, chat and file ownership, validates the message, checks the request rate limit, and reserves a monthly AI credit.
4. The agent receives the current file context, bounded diagram and document summaries, and chat history.
5. Gemini selects structured tools to create or update the design.
6. Tool executions are serialized, arguments and resulting graph state are validated, and each successful change is persisted in MongoDB before being streamed to the workspace.
7. The assistant summarizes the changes; completed chat history is saved. If generation fails or is stopped, already-committed changes remain in the file.

```mermaid
sequenceDiagram
    participant U as User
    participant W as Workspace
    participant A as Agent API
    participant G as Gemini
    participant M as MongoDB

    U->>W: Ask for a system design
    W->>M: Save pending edits via file API
    W->>A: Submit prompt
    A->>M: Check ownership, quota, and chat lease
    loop Bounded tool-calling steps
        A->>M: Reserve upstream request slot
        A->>G: Prompt, context and tools
        G-->>A: Tool calls and text
        A->>A: Validate arguments and graph
        A->>M: Persist successful update
        A-->>W: Stream tool result and updated design
    end
    A->>M: Save chat history and release lease
    A-->>W: Final response
```

### Agent tools

The agent uses structured operations rather than generating arbitrary frontend code or executable SQL.

| Category | Tools |
| --- | --- |
| Database schema | `create_table`, `create_tables`, `update_table`, `create_relation` |
| Diagram elements | `add_icon`, `add_shape`, `add_text`, `add_note` |
| Connections and layout | `connect_nodes`, `group_nodes`, `move_nodes`, `auto_layout` |
| Canvas management | `delete_elements`, `clear_canvas`, `read_canvas` |
| Documentation and assets | `write_document`, `search_icons` |

Table creation can be batched to reduce the number of model requests. Foreign key relationships validate referenced tables, primary or unique target columns, and compatible data types. The agent supports many-to-one and one-to-one relationships; many-to-many relationships are modeled using a junction table. Clearing the canvas requires an explicit confirmation argument, and the agent is instructed to use it only when requested.

### Diagram routing

- React Flow provides interactive positioning, selection and zooming.
- Every database relationship connects specific column sockets rather than relying on table-level arrows.
- The custom router uses independent cubic Bézier tangents for unobstructed wires. For blocked connections, it searches a diagonal visibility graph around node boundaries and smooths the resulting route.
- Hovering a wire or column highlights its associated connections and identifies the endpoints.
- Dagre organizes nodes with clearance, and Auto layout is available directly in the canvas toolbar.
- Geometry is recomputed from the current graph instead of storing fixed wire paths.

### Persistence and concurrency

Manual edits are debounced by **800 ms**, merged into pending patches, and sent serially from each workspace tab. Failed saves remain pending and can be retried from the save notification.

During an AI run, a MongoDB-backed chat lease prevents two simultaneous generations in the same chat. Each agent write checks the file revision (`updatedAt`) before modifying it, so an agent cannot silently overwrite an intervening edit from another session. The lease has a three-minute expiration for abandoned runs. Manual edits in the active workspace are temporarily disabled while the agent is working.

### Rate limiting and AI credits

Three separate limits protect against excessive requests and provider quota exhaustion.

| Limit | Default | Scope |
| --- | --- | --- |
| Gemini upstream requests | 10 per rolling minute | Shared across users and server instances; configurable from 1 to 10 |
| Agent API requests | 10 per rolling minute | Per authenticated user |
| AI credits | 30 per UTC calendar month | Per authenticated user; configurable |
| Model steps | Up to 8 per turn | Per agent generation |
| Transient provider retries | Up to 1 | Also counted against the shared Gemini limit |
| Agent route duration | 120 seconds | Per deployed function invocation |

The upstream limiter is implemented at the provider fetch boundary, not at the chat UI. Every model request, including subsequent tool-calling steps and retries, must atomically reserve a slot in MongoDB. Requests outside the window are discarded from the reservation history, and rejected requests receive HTTP 429 with a `Retry-After` header. Unlike an in-memory counter, this limiter is shared across Vercel function instances using the same database.

One monthly credit is charged per accepted prompt, even if the provider fails or the user stops generation. The monthly usage counter is also updated atomically.

## Local setup

### Prerequisites

- Node.js 24 and npm
- MongoDB connection URI (local MongoDB or MongoDB Atlas)
- Google OAuth web application credentials
- Google Gemini API key with access to the configured model

### 1. Clone and install

```bash
git clone https://github.com/its-bismay/sketcher.git
cd sketcher
npm ci
cp .env.example .env
```

### 2. Configure environment variables

Generate a Better Auth secret:

```bash
openssl rand -base64 32
```

Fill in the local `.env` file using `.env.example` as the template.

| Variable | Example / default | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | Public application origin |
| `BETTER_AUTH_URL` | `http://localhost:3000` | Same origin used by Better Auth and API origin validation |
| `BETTER_AUTH_SECRET` | Generated secret | Private signing secret, at least 32 characters |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017` | MongoDB connection string, including credentials if needed |
| `MONGODB_DB` | `sketcher` | Database name |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | Web application client identifier |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | Private OAuth client secret |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini API key | Private key for server-side generation |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Model ID in the example config; use a model available to your key |
| `GEMINI_REQUESTS_PER_MINUTE` | `10` | Shared rolling Gemini request limit |
| `AI_CREDITS_PER_MONTH` | `30` | Monthly prompt budget per user |

Never commit `.env` or expose server credentials through `NEXT_PUBLIC_` variables. The repository includes only the environment template.

### 3. Configure MongoDB and Google services

**MongoDB:** Create a database user with read/write access to the configured database and allow connections from the environment running Sketcher. For Atlas, provide its connection URI. Collections and application indexes are created automatically.

**Better Auth:** No separate Better Auth API key is required. Generate the signing secret above and set the correct base URL. For Google sign-in, supply credentials from a Google OAuth web application client.

**Google OAuth:** Configure the consent screen and register:

| Setting | Local value |
| --- | --- |
| Authorized JavaScript origin | `http://localhost:3000` |
| Authorized redirect URI | `http://localhost:3000/api/auth/callback/google` |

If the OAuth application is in testing mode, add the Google accounts you intend to use as test users.

**Gemini:** Obtain an API key from [Google AI Studio](https://aistudio.google.com/apikey) and choose a model your key supports. The environment verifier checks access rather than assuming that the example model is available.

### 4. Verify and run

```bash
npm run verify:env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The environment verification script checks required variables, URL consistency, OAuth client ID format, MongoDB connectivity and temporary writes, Gemini model availability, text generation and Zod tool calling. It consumes actual Gemini requests during verification. Google OAuth still requires manual sign-in verification.

To run the production build locally:

```bash
npm run build
npm run start
```

## Usage

1. Sign up or sign in using email/password or Google.
2. Create a project or open a blank file from the dashboard.
3. Open the agent and describe the system you want to design, or start building manually.
4. Inspect the generated tables, connections and documentation. Drag nodes, modify columns or ask follow-up questions.
5. Export your work or enable a read-only share link.

### Example prompts

> Design a food delivery database with users, restaurants, orders, and payments. Include primary keys, foreign keys, PostgreSQL, Redis, and a short design document.

> Create an event-driven notification architecture using an API gateway, Kafka, workers, MongoDB, and a retry queue. Explain the failure-handling flow.

> Add a subscriptions table referencing users and plans, connect the relationships, and update the document without removing the existing design.

### Keyboard shortcuts

Click the canvas before using diagram shortcuts.

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| V / Esc | Select / cancel tool | B | Database table |
| I | Technology icon picker | R | Rectangle |
| O | Ellipse | A | Arrow connection |
| L | Line connection | T | Text |
| N | Sticky note | F | Frame |
| Ctrl/⌘ + Z | Undo | Ctrl/⌘ + Shift + Z or Ctrl/⌘ + Y | Redo |
| Ctrl/⌘ + C | Copy selection | Ctrl/⌘ + V | Paste selection |
| Ctrl/⌘ + A | Select all nodes | Ctrl/⌘ + K | Command palette |
| Ctrl/⌘ + J | Open agent | Delete / Backspace | Delete selection |

## API reference

All private application routes require a valid Better Auth session and enforce resource ownership on the server.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET, POST | `/api/auth/[...all]` | Better Auth endpoints, including email authentication and Google OAuth |
| GET, POST | `/api/projects` | List or create projects |
| PATCH, DELETE | `/api/projects/:id` | Rename or delete a project |
| GET, POST | `/api/files` | List or create files |
| GET, PATCH, DELETE | `/api/files/:id` | Read, update, trash, restore, or permanently delete a file |
| POST | `/api/files/:id/duplicate` | Duplicate a file |
| POST | `/api/files/:id/share` | Enable, disable, or regenerate public sharing |
| GET, POST | `/api/files/:id/chats` | List or create a file's chats |
| GET, DELETE | `/api/chats/:id` | Read or delete a chat |
| POST | `/api/chat` | Submit a prompt and stream AI tool results |
| GET | `/api/usage` | Read monthly AI credit usage |
| GET | `/api/shared/:shareId` | Read the public rendering of an enabled share |

### Database model

| Collection | Purpose |
| --- | --- |
| `projects` | Project names, owner IDs and timestamps |
| `files` | Titles, project references, canvas graph, document blocks, layout mode, share state, trash state and timestamps |
| `chats` | File-scoped conversation history and generation leases |
| `usage` | Atomic monthly credit consumption, unique per owner and period |
| `rate_limits` | Atomic rolling request reservations, with automatic expiration of inactive records |
| Better Auth collections | Users, linked OAuth identities, sessions and authentication data |

Files can exist without a project. Deleting a project moves its files back to the root. Permanently deleting a trashed file also deletes its associated chats. Public share identifiers are generated from 24 cryptographically random bytes and expose only the fields needed to render the design.

### Security

- Server-side session and ownership verification for private resources.
- Origin checks for state-changing requests.
- Email sign-in and sign-up limit of five requests per minute through Better Auth.
- Zod validation of request bodies, diagram state and AI tool arguments.
- Document URL sanitization, prototype-key removal, and escaped diagram labels.
- Secrets remain server-side; public share responses omit private owner information and chat history.
- Provider errors are mapped to user-facing messages without returning credentials or internal error stacks.

## Deployment on Vercel

The repository includes [vercel.json](vercel.json), configured for Next.js, `npm ci`, `npm run build`, and Fluid Compute.

1. Import the GitHub repository into Vercel.
2. Select the Next.js framework preset and Node.js 24.x. Use the repository root.
3. Add the variables listed in `.env.example` in Vercel **Settings → Environment Variables**. Use the cloud MongoDB connection URI, not a localhost database.
4. Set both `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to the deployed application's actual HTTPS origin.
5. Add that origin and its `/api/auth/callback/google` redirect URI to the Google OAuth client settings.
6. Redeploy after changing environment variables and verify email and Google sign-in, file persistence, sharing, and AI generation.

For example, for a deployment at `https://your-domain.vercel.app`:

```env
NEXT_PUBLIC_APP_URL=https://your-domain.vercel.app
BETTER_AUTH_URL=https://your-domain.vercel.app
```

Google OAuth redirect URI:

```text
https://your-domain.vercel.app/api/auth/callback/google
```

Use a stable production domain because request-origin validation and OAuth callbacks depend on it. The agent route declares a 120-second execution limit; the deployed project's function settings must support that duration.

## Tests and results

### Deterministic tests

These tests do not make real Gemini requests and do not require the app server to be running.

```bash
npm run test:canvas
npm run test:wires
npm run test:agent
npm run test:agent-reliability
npm run test:polish
npm run lint
npm run build
```

### Agent reliability evaluation

**Latest local evaluation (December 21, 2026): 76/76 deterministic agent tests and 3/3 live Gemini prompt tests passed.**

The deterministic suite exercises all 17 production agent tools against isolated workspaces using the actual Zod schemas, canvas operations, Dagre layout and BlockNote Markdown parser. Each case checks the resulting state, not just the tool's success flag. Rejected operations are checked for both unchanged workspace state and zero successful commits.

| Test category | Passed | Failed | Coverage |
| --- | ---: | ---: | --- |
| Table creation and editing | 17/17 | 0 | Primary keys, column constraints, atomic batches, duplicate names, targeted updates |
| Database relationships | 16/16 | 0 | FK direction, matching types, 1:1 and N:1, idempotency, reference cleanup |
| Architecture diagrams | 21/21 | 0 | Technology icons, generic edges, grouping, selective deletion, movement, LR/TB layout |
| Document generation | 8/8 | 0 | Editable blocks, append/replace, HTML/image stripping, size limits, parser failure |
| Concurrency and recovery | 10/10 | 0 | Serialized writes, failed commits, duplicate concurrent calls, cancellation |
| Agent context | 4/4 | 0 | Read-only snapshots and bounded context size |
| **Total** | **76/76 (100%)** | **0** | **No skipped tests** |

Highlights:

- 20 concurrent table-creation calls saved 20 unique nodes with at most one commit active at a time.
- Invalid and duplicate operations left the canvas/document unchanged.
- A failed write did not advance the agent's internal state; subsequent valid operations could still succeed.
- A regression discovered by the suite caused later Markdown writes in the same server process to fail due to conflicting BlockNote DOM globals. Reusing the same server document fixed the issue; repeated document writes now pass.

Run the full deterministic agent evaluation without an API key, database or application server:

```bash
npm run test:agent-reliability
```

#### Live Gemini prompt evaluation

| Scenario | Measured outcome | Result |
| --- | --- | --- |
| Create a customer/order schema | Two requested tables, matching FK types, one N:1 relationship; layout tool called | Pass |
| Append a retry-policy section | Existing document preserved; new editable heading and paragraph; canvas unchanged | Pass |
| Add a unique email field to an existing table | Correct column added, existing IDs and primary key preserved, audit table content unchanged | Pass |
| **Total** | **3/3 prompt scenarios (100% in this run)** | **Pass** |

Model: `gemini-3.5-flash-lite`. These tests send real natural-language prompts using Sketcher's production Gemini provider, instructions, tools and MongoDB-backed rate limiter. The model selects the tools itself. Workspace commits are isolated in memory; no existing user files are changed.

```bash
npm run test:agent-live
```

This optional suite requires the configured MongoDB connection and Gemini API key in `.env`, and consumes real Gemini quota. The live result is a three-prompt smoke test, not a statistically representative measure of model accuracy. The deterministic suite measures tool execution and validation, not the model's ability to choose the correct tools for arbitrary prompts.

### Integration tests

Run with the configured MongoDB connection and the application running at `BETTER_AUTH_URL`.

```bash
npm run test:rate-limit
npm run test:phase2
npm run test:phase4
```

The authentication and agent HTTP tests create isolated temporary accounts and remove their own test data. The rate-limit test uses real MongoDB atomic writes and a simulated upstream request; it does not consume provider quota.

Optional live Gemini verification:

```bash
npm run test:phase4 -- --live
```

This sends a real generation request and verifies tool execution, streaming, saved tables, relationships, documentation, and credit accounting. It consumes Gemini quota.

### Recorded verification results

The 76-case agent suite, three live prompt checks, all 17 existing deterministic regression tests and ESLint were re-run on December 21, 2026. The HTTP integration, database concurrency and production build results below are historical implementation checks. The latest full HTTP live test could not complete because the local Next.js dev server encountered filesystem watcher errors; the direct live prompt suite above completed independently.

| Test | Result |
| --- | --- |
| Canvas operations and PDF document export | 7/7 passed |
| Wire routing and endpoint geometry | 5/5 passed |
| Agent operations, validation and serialized commits (original suite) | 4/4 passed |
| Agent reliability (new deterministic suite) | 76/76 passed |
| Real Gemini prompt evaluation | 3/3 passed |
| Document sanitization | 1/1 passed |
| Authentication, session-aware navbar, file/project API and sharing | 50 HTTP checks passed |
| Agent API, chat ownership, rate limits and credits | 18 HTTP checks passed |
| Global rate limiter concurrency | 15 concurrent reservations: 10 accepted, 5 rejected with HTTP 429; expired slots released |
| Atomic monthly credits (test cap of 3) | 8 concurrent attempts: 3 accepted, 5 rejected |
| ESLint | Passed |
| Production build | Passed |

These are functional and concurrency verification results from local development, not throughput benchmarks or measurements of a hosted deployment.

## Project structure

```text
sketcher/
├── public/                     # Sketcher branding
├── scripts/                    # Environment checks and test suites
├── src/
│   ├── app/
│   │   ├── (app)/              # Dashboard and authenticated workspace
│   │   ├── (auth)/             # Login and signup
│   │   ├── api/                # Authentication, files, projects and agent
│   │   ├── s/                  # Public read-only shared workspace
│   │   └── page.js             # Animated landing page
│   ├── components/
│   │   ├── canvas/             # Node editor, sockets, edges and tools
│   │   ├── dashboard/          # File and project management
│   │   ├── marketing/          # Animated product demonstrations
│   │   ├── workspace/          # Agent, document and export controls
│   │   └── ui/                 # Shared UI components
│   ├── content/                # Demo scenarios and icon registry
│   ├── hooks/                  # Autosave, demo timing and element sizing
│   └── lib/
│       ├── ai/                 # Gemini, agent instructions, tools and limiter
│       ├── auth/               # Better Auth client and server configuration
│       ├── canvas/             # Graph model, layout, validation and routing
│       ├── db/                 # MongoDB access and API helpers
│       └── export/             # PNG, SVG and PDF generation
├── .env.example
├── next.config.mjs
├── package.json
└── vercel.json
```

## Limitations and design trade-offs

- The workspace is designed for individual editing and read-only sharing; real-time multi-user collaboration is not implemented. Autosave ordering is local to each tab, while agent writes use revision checks.
- AI outputs should be reviewed by the user. Schema constraints describe the design and are not executed against a target database.
- Agent context is bounded to the first 150 nodes, 250 edges, 50 columns per summarized table and 16,000 serialized document characters. Large designs may require multiple focused prompts.
- Attachments support up to three small text/code files (24 KB each), with a combined prompt/attachment limit of 48,000 characters. PDFs and images are not supported as agent attachments.
- Undo/redo history is session-local, not stored as a persistent version history.
- Overlapping cards can make unobstructed wire routing impossible. Auto layout and manual positioning provide room for clearer connections.
- PDF exports preserve custom diagram appearance by rasterizing the diagram, while document text uses basic jsPDF formatting and pagination. Rich inline styling, embedded media and non-Latin fonts are not fully reproduced.
- SVG uses HTML foreign objects, which are not supported by every external vector editor. Public viewers can export PNG, SVG and PDF, while JSON and Markdown exports are offered in the owner workspace.
- A few technology brands use generic fallback glyphs when their icons are unavailable.
- Email/password authentication does not require email verification; transactional email, password reset and automatic account linking are not implemented.
- The provider rate limit is shared intentionally to protect a single Gemini quota, so one active user can temporarily reduce available request slots for others.
- The production deployment configuration is included, but hosted service performance depends on the actual MongoDB, Gemini and Vercel environment.
