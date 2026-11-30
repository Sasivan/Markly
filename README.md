<div align="center">

# 🔖 Markly

### *The Intelligent Visual Bookmark Manager & Personal Knowledge Workspace*

[![Next.js](https://img.shields.io/badge/Next.js-16.4.5-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Realtime_&_Auth-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![SQLite](https://img.shields.io/badge/SQLite-Drizzle_ORM-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://sqlite.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Modern_UI-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

<p align="center">
  A privacy-first, high-performance bookmark operating system featuring interactive local knowledge graphs, real-time visit telemetry, dynamic forgotten bookmarks timelines, and custom visual intelligence analytics.
</p>

---

![Markly Workspace Hero](docs/screenshots/hero_folder_workspace.png)

</div>

---

## 🌟 Overview

Modern bookmark managers often become digital graveyards where links are saved once and forgotten forever. **Markly** reinvents link management by combining:

- **Hierarchical multi-level nested folders** with custom color and icon branding.
- **Interactive Force-Directed Knowledge Graphs** connecting bookmarks, tags, and domain clusters.
- **Universal Visual Intelligence Studio** with customizable Observable Plot charts and real-time layout widgets.
- **Zero-trust server-side session authentication** backed by Supabase GoTrue and multi-tenant Row-Level Security (RLS).
- **Fast local database engine** powered by SQLite (`better-sqlite3`) and Drizzle ORM, with cloud PostgreSQL replication readiness.

---

## 📸 Core Features & Visual Tour

### 1. Multi-Tenant Authentication & Session Security
Secure authentication via **Google OAuth**, **GitHub OAuth**, or **Email/Username + Password**. Guest mode provides full local exploration with zero external network dependencies.

<div align="center">
  <table>
    <tr>
      <td width="50%" align="center"><b>Sign In Modal</b></td>
      <td width="50%" align="center"><b>Sign Up Modal</b></td>
    </tr>
    <tr>
      <td><img src="docs/screenshots/auth_modal_login.png" alt="Markly Sign In Modal" width="100%"/></td>
      <td><img src="docs/screenshots/auth_modal_signup.png" alt="Markly Sign Up Modal" width="100%"/></td>
    </tr>
  </table>
</div>

### 2. Deep Visual Analytics & Telemetry
Observable Plot metrics track tag distributions, domain authority, activity timelines, and forgotten bookmarks.

<div align="center">
  <img src="docs/screenshots/analytics_radar_donut.png" alt="Category Fingerprint & Tag Distribution" width="100%"/>
</div>

### 3. Obsidian-Style Knowledge Graph
Explore relationships between tags, folders, and domains with interactive canvas nodes.

<div align="center">
  <img src="docs/screenshots/knowledge_graph_view.png" alt="Knowledge Graph Visualization" width="100%"/>
</div>

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework** | Next.js 16.4.5 (App Router, Turbopack) |
| **Runtime & UI** | React 19.3.1, Tailwind CSS v4, Lucide Icons, Skullet |
| **State & Data** | TanStack Query v5, TanStack Table v8, Zustand |
| **Visualizations** | Observable Plot, ECharts, Recharts, React Force Graph 2D, Graphology |
| **Database & ORM** | SQLite (`better-sqlite3`), PostgreSQL (`postgres`), Drizzle ORM |
| **Authentication** | Supabase SSR (`@supabase/ssr`, `@supabase/supabase-js`) |
| **Testing & Quality**| Vitest, Playwright, ESLint 9 (Native Flat Config) |

---

## 📁 Repository Organization

```text
├── Project-1/               # Core Next.js 16 application root
│   ├── app/                 # Next.js App Router pages and API routes
│   ├── components/          # Reusable UI, dialogs, widgets, and layout
│   ├── lib/                 # Shared utilities, presets, and visualization engines
│   ├── server/              # Server-side database, scraper, and auth logic
│   ├── public/              # Static assets and browser extension files
│   └── tests/               # Vitest unit test suite and Playwright E2E tests
├── docs/                    # Technical documentation and visual assets
│   ├── README.md            # Technical documentation index
│   ├── design-system-guide.md # Active design system and aesthetic standards
│   ├── screenshots/         # Canonical UI reference screenshots
│   └── archive/             # Historical phase plans and audit records
├── README.md                # Product overview (this file)
└── vercel.json              # Monorepo deployment configuration
```

---

## 🚀 Quickstart

To run the application locally:

```bash
# 1. Navigate to the application root
cd Project-1

# 2. Install dependencies
npm install

# 3. Configure local environment
cp .env.example .env.local

# 4. Seed sample data (10 folders, 200 rich bookmarks)
npm run db:seed-rich

# 5. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

For complete development, testing, and deployment instructions, refer to the [Application README](Project-1/README.md).
