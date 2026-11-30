# Markly — Application Developer Guide

This document contains technical developer documentation for the Markly application located in `Project-1/`.

---

## 🏗️ Architecture & Component Boundaries

Markly is built on **Next.js 16 (App Router)** with **React 19** and **Drizzle ORM**.

```text
Project-1/
├── app/                      # Next.js App Router
│   ├── api/                  # Secure server-side REST API route handlers
│   ├── layout.tsx            # Root HTML shell, providers, and theme script
│   ├── page.tsx              # Dynamic SSR root workspace entry point
│   ├── providers.tsx         # TanStack Query & ThemeProvider wrappers
│   └── globals.css           # Tailwind v4 theme variables and design tokens
├── components/               # React client and server UI components
│   ├── auth/                 # AuthContext and login/signup dialogs
│   ├── folder/               # Folder visual analytics and intelligence tabs
│   ├── graph/                # Knowledge graph 2D canvas visualization
│   ├── home/                 # Workspace home, 365-day heatmap, layout boxes
│   ├── modals/               # Universal modals (Chrome extension, preview, etc.)
│   ├── presets/              # Universal visual preset hub
│   ├── sidebar/              # Multi-level folder navigation tree and dialogs
│   ├── table/                # TanStack virtualized bookmark table
│   ├── ui/                   # Shared primitive components (buttons, dialogs, inputs)
│   └── viz/                  # Observable Plot views, studio boxes, and builders
├── lib/                      # Client & shared libraries
│   ├── presets/              # Unified preset engine, adapters, and schemas
│   ├── supabase/             # Browser and server Supabase client constructors
│   ├── viz/                  # Visualization configurations and date utilities
│   └── utils.ts              # ClassName merging and styling helpers
├── server/                   # Server-only execution layer
│   ├── auth/                 # CSRF protection, admin checks, and requireUser()
│   ├── db/                   # Drizzle ORM schemas, SQLite client, and repository
│   ├── import-export/        # Netscape HTML, CSV, and Markdown parsers
│   └── scraper/              # SSRF-guarded metadata and favicon fetcher
├── public/                   # Static assets
│   ├── extension/            # Chrome/Edge browser extension package
│   └── icons/                # High-resolution website domain icons
└── tests/                    # Automated testing suite
```

---

## 📜 Development Commands

All commands should be executed from within the `Project-1/` directory:

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Launch local development server on port 3000 (`next dev --port 3000`) |
| `npm run build` | Compile production application with Turbopack |
| `npm run start` | Start production server |
| `npm run lint` | Execute ESLint 9 using native flat configuration (`eslint.config.mjs`) |
| `npm test` | Run complete unit and integration test suite via Vitest |
| `npm run test:e2e` | Run Playwright end-to-end browser tests |
| `npm run db:seed` | Seed basic starter library into local database |
| `npm run db:seed-rich` | Seed comprehensive 10-folder, 200-bookmark dataset |

---

## ⚙️ Environment Configuration

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

### Supported Variables

| Variable | Required | Default | Purpose |
| :--- | :---: | :--- | :--- |
| `DATABASE_MODE` | No | `sqlite` | Database engine mode (`sqlite` or `postgres`). |
| `DATABASE_SQLITE_PATH` | No | `./data/markly.db` | File path for local SQLite database. |
| `NEXT_PUBLIC_APP_URL` | Yes | `http://localhost:3000` | Application base URL used for CSRF origin validation. |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | `https://your-project.supabase.co` | Supabase project endpoint for cloud auth. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | — | Supabase public anonymous client key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | — | Supabase admin key for server operations. |
| `ADMIN_EMAIL` | No | `admin@example.com` | Email with administrative workspace privileges. |

> **Guest Mode**: If Supabase credentials are not configured or the network is offline, Markly automatically enters **Guest Explorer Mode**, running locally against SQLite without blocking or throwing network errors.

---

## 🛡️ Security Invariants

- **Verified Server Sessions Only**: User identity is resolved strictly on the server via `supabase.auth.getUser()`. Identity is **never** accepted from query parameters, request bodies, or custom client cookies.
- **Tenant Isolation**: Every database read, update, or delete by ID must filter by `user_id = session.user.id`.
- **SSRF Protection**: All outbound scraping calls (`/api/scrape`) validate URLs against private IP ranges (`127.0.0.1`, `10.0.0.0/8`, `192.168.0.0/16`, link-local, cloud metadata services) using `server/scraper/ssrf.ts`.
- **CSRF Defense**: All state-mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`) are verified against `Origin` and `Referer` headers matching `NEXT_PUBLIC_APP_URL`.
- **AI Keys Privacy**: User-configured Gemini/LLM keys reside exclusively in browser `localStorage` and are passed per-request. No centralized AI keys are stored or logged on the server.

---

## 🧪 Testing

Markly maintains 100% passing test suites:

```bash
# Run Vitest test suite (176 tests across 12 files)
npm test

# Run TypeScript typecheck without emit
npx tsc --noEmit

# Run ESLint checks
npm run lint
```
