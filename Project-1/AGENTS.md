# Markly — Agent Guidelines & Architecture Invariants

## Security rules — apply to every task

Identity comes ONLY from a verified Supabase session on the server (`supabase.auth.getUser()`). Never read `userId`, `email`, `role` or `isAdmin` from query params, body, cookies or headers. Every read/update/delete by id must also filter by the session user's id. No new API route without an auth check, zod validation, an ownership check, generic error messages, and tests for 401 and cross-user access. Never use the service-role key or `auth.admin.*` in a browser-reachable route unless the caller is verified and the action is limited to their own account. Never hardcode emails, user IDs or keys. Never put secrets in cookies, API responses or logs. Never add temporary or developer-only bypasses; if a feature seems to need an exception, stop and ask.

---

## 1. Application Overview

**Markly** is an AI-powered visual bookmark and knowledge management platform.
Key capabilities include:
- Visual knowledge graph exploration and customized interactive visualizers.
- Semantic search, full-text search, and multi-faceted filtering.
- AI-assisted auto-tagging, metadata enrichment, and link summarization.
- Folder hierarchies, smart collections, and bookmark organization.
- Soft-deletion lifecycle via Recycle Bin with restore/permanent deletion.
- Cross-platform bookmark import/export (HTML, JSON, Netscape formats).
- Chrome browser extension for one-click saving directly to the user's library.

---

## 2. Technology Stack & Runtime

- **Framework**: Next.js 16.4.5 (App Router, Turbopack default)
- **UI Runtime**: React 19.3.1
- **Styling**: Tailwind CSS v4 + Radix UI Primitives + Lucide React icons
- **Database & ORM**: Drizzle ORM with multi-dialect support (SQLite in local development, PostgreSQL in production)
- **Authentication**: Supabase Auth (server-verified session cookies)
- **Validation**: Zod schema validation on all API endpoints and forms
- **Testing**:
  - Unit & Integration: Vitest (`npm test`)
  - End-to-End: Playwright (`playwright.config.ts`)
- **Linting**: Native ESLint 9 Flat Config (`eslint.config.mjs`)

---

## 3. Directory Layout & Responsibilities

All application source code resides under `Project-1/`:

```text
Project-1/
├── app/                  # Next.js App Router
│   ├── (auth)/           # Authentication routes (login, sign-up, callback)
│   ├── api/              # Secure server endpoints (bookmarks, folders, tags, search, AI)
│   ├── bin/              # Recycle bin route
│   ├── dashboard/        # Main bookmark manager dashboard & views
│   ├── settings/         # User preferences, AI API key configs, imports/exports
│   ├── share/            # Publicly shared bookmark/folder collections
│   ├── layout.tsx        # Root layout with providers (theme, query, auth)
│   └── page.tsx          # Marketing / landing page
├── components/           # Domain-focused UI components
│   ├── bookmarks/        # Bookmark cards, grid, list, and detail components
│   ├── dashboard/        # Dashboard layout, top bar, and metrics
│   ├── folders/          # Folder tree, folder dialogs, hierarchy navigation
│   ├── modals/           # Create/edit dialogs, bulk actions, confirmation modals
│   ├── search/           # Omnibar, semantic search input, filter pills
│   ├── settings/         # Settings forms, import/export panels, AI key inputs
│   ├── tags/             # Tag management, tag cloud, badge selectors
│   ├── ui/               # Reusable primitive UI components (buttons, dialogs, inputs)
│   └── viz/              # Interactive knowledge graph & visualizer canvas
├── lib/                  # Shared utilities, client hooks, API helpers
│   ├── api/              # Client-side API fetchers
│   ├── hooks/            # Custom React hooks
│   ├── presets/          # Visualization preset templates
│   ├── utils/            # String, URL, and formatting utilities
│   └── viz/              # Visualizer engines and graph layout algorithms
├── server/               # Server-only backend infrastructure
│   ├── auth/             # Supabase session verification & auth helpers
│   ├── db/               # Drizzle database connection, client, and table schemas
│   └── scraper/          # URL metadata extraction and content scraper
├── public/               # Static web assets & public downloads
│   └── extension/        # Chrome Extension package (manifest.json, background, popup)
├── supabase/             # Database migrations and Supabase configuration
│   └── migrations/       # SQL migration scripts
├── tests/                # Test suites
│   ├── bookmarks.test.ts # Bookmark CRUD and lifecycle tests
│   ├── folders.test.ts   # Folder hierarchy tests
│   ├── search.test.ts    # Search indexing & retrieval tests
│   └── ...               # Additional integration & unit tests
├── docs/                 # (Root docs/ directory holds canonical project documentation)
├── eslint.config.mjs     # ESLint 9 flat configuration
├── drizzle.config.ts     # Drizzle ORM configuration
└── package.json          # Dependencies and npm scripts
```

---

## 4. Key Development Commands

Always execute commands inside the `Project-1/` directory:

| Command | Purpose |
|---|---|
| `npm run dev` | Launch local development server with Turbopack (http://localhost:3000) |
| `npm run build` | Compile optimized production application bundle |
| `npm run lint` | Run ESLint 9 checks across all source files |
| `npm test` | Execute Vitest unit and integration test suite |
| `npm run db:seed-rich` | Seed rich mock dataset (folders, bookmarks, tags) for local dev |
| `npm run db:push` | Push schema changes directly to SQLite database |

---

## 5. Architectural Invariants & Protected Paths

1. **Multi-Tenant Ownership & Isolation**:
   - The session user ID is obtained ONLY through `supabase.auth.getUser()`.
   - Never trust client-provided `userId`, `email`, or role flags.
   - All database queries for user resources must include `eq(schema.userId, session.user.id)`.

2. **Protected Code & Directories**:
   Do NOT delete, rewrite, or modify these without explicit instructions:
   - `supabase/migrations/` — Database schema migration history.
   - `server/auth/` — Session validation and auth middleware.
   - `server/db/` — Database schemas and Drizzle clients.
   - `server/scraper/` — Metadata scraping pipeline.
   - `public/extension/` — Active Chrome browser extension.
   - `lib/presets/` & `lib/viz/` — Graph visualization engines and presets.

3. **Client-Side AI Keys**:
   - Third-party AI keys (OpenAI, Anthropic, Google Gemini, Groq) are configured by the user and stored client-side in browser storage or passed in temporary session headers.
   - Never commit, log, or persist AI API keys into server databases or backend configuration.

4. **Testing Invariants**:
   - Never delete failing test files to achieve green builds; fix underlying code or fixtures.
   - Unit/integration tests must use Vitest (`npm test`).
   - Browser E2E tests are configured in `playwright.config.ts` matching `*.e2e.test.ts`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
