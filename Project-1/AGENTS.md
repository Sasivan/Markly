# Markly — Agent Guidelines & Architecture Invariants

## Security rules — apply to every task

Identity comes ONLY from a verified Supabase session on the server (`supabase.auth.getUser()`). Never read `userId`, `email`, `role` or `isAdmin` from query params, body, cookies or headers. Every read/update/delete by id must also filter by the session user's id. No new API route without an auth check, zod validation, an ownership check, generic error messages, and tests for 401 and cross-user access. Never use the service-role key or `auth.admin.*` in a browser-reachable route unless the caller is verified and the action is limited to their own account. Never hardcode emails, user IDs or keys. Never put secrets in cookies, API responses or logs. Never add temporary or developer-only bypasses; if a feature seems to need an exception, stop and ask.

---

## 1. Application Overview

**Markly** is an AI-powered visual bookmark and knowledge management platform built as a single-route Next.js workspace (`app/page.tsx` + `components/markly-workspace.tsx`, with view switching by workspace state) plus public share views (`app/share/[folderId]/page.tsx`).

Key capabilities include:
- Visual knowledge graph exploration and customizable interactive visualizers (T1 Sites, T2 ObservableHQ Plots, T3 Classic Recharts, T4 Intelligence Systems).
- Full-text & descriptive search (`components/command-palette.tsx`, `components/search/search-results-view.tsx`).
- AI-assisted auto-tagging, metadata enrichment, and link summarization via browser-stored user API keys.
- Nested folder hierarchies, smart rule collections, tab session stashing, and bookmark organization.
- Soft-deletion lifecycle via Recycle Bin with configurable retention and restore/permanent deletion.
- Cross-platform bookmark import/export (HTML, JSON, Netscape formats).
- Chrome browser extension (`public/extension/`) for one-click saving directly to the user's library.

---

## 2. Technology Stack & Runtime

- **Framework**: Next.js 16.4.5 (App Router, Turbopack default; `proxy.ts` middleware)
- **UI Runtime**: React 19.3.1
- **Design System & Primitives**: `shadcn/ui` (`base-nova` style in `components.json`) backed by **`@base-ui/react`** (`^1.9.0`) + Tailwind CSS v4 + `class-variance-authority` + `clsx`/`tailwind-merge` + `lucide-react` icons. (Do NOT install or mix Radix UI or React Aria primitives.)
- **Database & ORM**: Drizzle ORM with `better-sqlite3` (`sqlite` locally/dev/tests) and `postgres` + Supabase sync/migrations (`supabase/migrations/`)
- **Authentication**: Supabase Auth (server-verified session cookies via `@supabase/ssr`)
- **Validation & Data**: Zod + React Hook Form + TanStack Table (`@tanstack/react-table`) + TanStack Query (`@tanstack/react-query`) + `cmdk`
- **Testing**:
  - Unit & Integration: Vitest (`npm test`)
  - End-to-End: Playwright (`npm run test:e2e`, configured in `playwright.config.ts`)
- **Linting**: Native ESLint 9 Flat Config (`eslint.config.mjs`)

---

## 3. Actual Repository Layout

Canonical documentation lives in the root `docs/` directory (`docs/design-system-guide.md`, `docs/production-hardening-and-unslop-prompts.md`). All application source code lives inside `Project-1/`:

```text
Mio/
├── .github/workflows/ci.yml        # GitHub Actions CI pipeline
├── docs/                           # Canonical documentation, baseline metrics & archives
└── Project-1/
    ├── app/                        # Next.js App Router (single-route workspace)
    │   ├── api/                    # Route handlers:
    │   │   ├── ai/suggest/
    │   │   ├── auth/{check-username,login,resolve-identifier,sync-user}/
    │   │   ├── bookmarks/{bulk,bulk-copy,stash-tabs,[id]/{ai-summary,copy,visit}}/
    │   │   ├── domain/[domain]/
    │   │   ├── export/  ├── feedback/{[id]/{reply,status}}/
    │   │   ├── folders/{reorder,[id]/copy}/
    │   │   ├── graph/  ├── health-check/  ├── home-widgets/  ├── import/
    │   │   ├── recycle-bin/[id]/  ├── scrape/  ├── shares/[token]/
    │   │   ├── smart-collections/  ├── stats/  ├── user/profile/  └── workspace/bootstrap/
    │   ├── share/[folderId]/       # Public shared collection route
    │   ├── globals.css             # Tailwind v4 tokens, warm-stone & graphite themes
    │   ├── layout.tsx              # Root layout
    │   ├── providers.tsx           # NextThemes, QueryClient, AuthProvider, Base UI Toaster
    │   └── page.tsx                # Workspace entry (authenticated user or guest explorer mode)
    ├── components/
    │   ├── ui/                     # Shared Base UI-backed shadcn primitives & universal pickers:
    │   │   │                       # alert, alert-dialog, badge, bookmark-icon, button, card, checkbox,
    │   │   │                       # combobox, command, confirm-delete-modal, context-menu, dialog,
    │   │   │                       # dropdown-menu, empty, empty-state, field, hover-card, input,
    │   │   │                       # input-group, label, modal-format-controls, page-layout, popover,
    │   │   │                       # radio-group, scroll-area, select, separator, sheet, skeleton,
    │   │   │                       # spinner, switch, table, tabs, toast, toggle, toggle-group, tooltip,
    │   │   │                       # universal-color-picker, universal-folder-select, universal-icon-picker
    │   ├── ai/                     # AI API key settings modal
    │   ├── auth/                   # Auth context and auth modal
    │   ├── collections/            # Folder collections view, smart collections view, subfolder bar
    │   ├── domain/                 # Domain insights analytics view
    │   ├── feedback/               # User feedback & admin moderation view
    │   ├── folder/                 # Folder visual analytics panel
    │   ├── folders/                # Folder routing & share collection modals
    │   ├── graph/                  # Interactive Obsidian knowledge graph
    │   ├── home/                   # Workspace home, DashboardWidgetBox (12-col Bento), HomeLayoutModal, heatmap, scratchpad
    │   ├── icons/                  # FolderIconRenderer
    │   ├── insights/               # Library insights view
    │   ├── modals/                 # Add/copy bookmark, folder tree select, smart collection, cleanup, stash, site preview
    │   ├── presets/                # UniversalPresetHub
    │   ├── profile/                # User profile & DiceBear avatar modal
    │   ├── search/                 # Search results view
    │   ├── sessions/               # Stashed tab sessions view
    │   ├── shared/                 # Shared links management view
    │   ├── sidebar/                # Sidebar tree, folder node & folder modals
    │   ├── table/                  # TanStack BookmarkTable, bulk action bar & edit bookmark modal
    │   ├── trash/                  # Recycle bin view
    │   ├── viz/                    # VisualsPageView, UniversalVisualBuilderModal (T1–T4), studio boxes & charts
    │   └── *.tsx                   # markly-workspace, app-header, command-palette, global-paste-listener, add-bookmark-modal, import-export-modal
    ├── lib/
    │   ├── presets/                # Visualization preset templates (protected)
    │   ├── supabase/               # Browser & server Supabase clients
    │   ├── viz/                    # Visualizer engines & plot engine (protected)
    │   ├── ai-config.ts            # Client-side AI key helpers
    │   ├── use-resizable-modal.tsx # 8-direction modal resizing & format persistence hook
    │   └── utils.ts                # cn(), URL/date formatting helpers
    ├── server/
    │   ├── ai/                     # AI prompt & suggestion helpers
    │   ├── auth/                   # Session verification & admin helpers
    │   ├── db/                     # Drizzle client, schema, repository, seeding
    │   ├── import-export/          # Bookmark HTML/JSON parsers & serializers
    │   ├── scraper/                # URL metadata scraper, SSRF guard & rate limiter
    │   └── supabase/               # Cloud sync & Supabase client manager
    ├── scripts/                    # Auditing & utility scripts (count-slop.js, etc.)
    ├── public/extension/           # Active Chrome extension package
    ├── supabase/migrations/        # SQL migration history
    └── tests/                      # Vitest suites + Playwright *.e2e.test.ts
```

---

## 4. Key Development Commands

Always execute commands inside `Project-1/`:

| Command | Purpose |
|---|---|
| `npm run dev` | Launch local development server with Turbopack (`http://localhost:3000`) |
| `npm run build` | Compile optimized production application bundle |
| `npm run lint` | Run ESLint 9 checks across all source files |
| `npm test` | Execute Vitest unit and integration test suite |
| `npm run test:e2e` | Run Playwright end-to-end & characterization tests |
| `npm run db:seed-rich` | Seed rich mock dataset (folders, bookmarks, tags) for local dev |
| `node scripts/count-slop.js` | Run UI un-slop baseline/hygiene audit |

---

## 5. Protected Behavior & Architectural Invariants

Do NOT break, remove, or regress any of the following protected systems unless explicitly instructed and guarded by characterization tests:

1. **Modal & Popup Resizing (`lib/use-resizable-modal.tsx`, `components/ui/modal-format-controls.tsx`)**:
   - 8-direction modal edge/corner resizing and viewport bounds clamping.
   - Horizontal vs. vertical format toggle (`toggleFormat`) and **"Reset to defaults"** control (appearing only when custom dimensions/format differ from defaults).
   - Saved `localStorage` sizing/format keys so existing user dimensions persist cleanly across sessions.
2. **Protected Universal Components**:
   - `components/ui/universal-folder-select.tsx` (`components/modals/folder-tree-select.tsx`)
   - `components/ui/universal-icon-picker.tsx`
   - `components/ui/universal-color-picker.tsx`
   - `components/presets/universal-preset-hub.tsx`
   - `components/viz/universal-visual-builder-modal.tsx` (T1–T4 tabs, live preview, presets, validation, footer destination selector)
   - `components/ui/confirm-delete-modal.tsx`
   - `components/command-palette.tsx`
   - `components/global-paste-listener.tsx`
3. **Dashboard Grid & Visual Studio Layouts (`components/home/dashboard-widget-box.tsx`, `components/home/home-layout-modal.tsx`, `components/viz/visuals-page-view.tsx`)**:
   - 12-column responsive Bento grid, column spans (`2/3/4/6/8/9/12`), 1x/2x row spans, widget resizing, item limits, cover styles, custom defaults, section ordering, and `localStorage` persistence.
   - Drag-and-drop across sidebar folders, bookmark table rows, Kanban board, and dashboard widgets.
4. **Existing API Contracts & Protected Infrastructure**:
   - Preserve existing API route paths, request/response shapes, `supabase/migrations/`, `server/auth/`, `server/scraper/`, `public/extension/`, `lib/presets/`, and `lib/viz/` unless an explicit hardening phase calls for a documented change.
5. **Multi-Tenant Isolation & Client-Side AI Keys**:
   - Identity comes ONLY from `supabase.auth.getUser()`.
   - User-provided Gemini/AI API keys remain browser-only and must never be persisted or logged server-side.
6. **Testing Invariants**:
   - Never delete failing test files to achieve green builds; fix underlying code or fixtures.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
