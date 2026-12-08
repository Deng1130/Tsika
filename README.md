<div align="center">

# Tsika

**A modern, real-time messaging web application built with Next.js, TypeScript, Tailwind CSS, shadcn/ui, and Supabase.**

[**Live Demo → tsika.vercel.app**](https://tsika.vercel.app)

[![Next.js](https://img.shields.io/badge/Next.js-16.5.0-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-4.24.1-000000?style=for-the-badge&logo=shadcnui&logoColor=white)](https://ui.shadcn.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Auth%20%2B%20Realtime-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Deployed-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://tsika.vercel.app)

</div>

---

## Table of Contents

- [About](#about)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Running Locally (For Teammates)](#running-locally-for-teammates)
- [Available Scripts](#available-scripts)
- [Documentation](#documentation)
- [Troubleshooting](#troubleshooting)

---

## About

**Tsika** is a full-stack, real-time messaging web application designed around a clean sidebar-and-thread workflow on desktop and seamless list-to-chat navigation on mobile. It features **Tsika's own original visual identity**—crafted with custom brand assets, accessible typography, and curated color palettes rather than copying existing messaging apps.

- **Live Deployment**: [https://tsika.vercel.app](https://tsika.vercel.app)
- **Repository**: [https://github.com/Deng1130/Tsika](https://github.com/Deng1130/Tsika)

---

## Features

- **Email/Password & Google OAuth**: Sign up, log in, reset forgotten passwords, and stay authenticated across refreshes—with mandatory `@username` onboarding for new users.
- **Username-Only Discovery**: Search for other users strictly by their unique, case-insensitive `@username` (email addresses are never searchable or exposed).
- **Deduplicated 1:1 Chats**: Start or resume direct conversations between two users without creating duplicate threads.
- **Group Chats with Admin Roles**: Create named group conversations with avatars, manage members, and enforce owner/admin permissions.
- **Real-Time Messaging, Replies & Reactions**: Instant message delivery via Supabase Realtime WebSockets, keyset pagination for message history, direct message reply previews, and toggleable emoji reactions.
- **15 MB Private Photo & Video Sharing**: Upload images and videos up to 15 MB with pre-send previews, upload progress bars, inline playback, and authorized signed URLs backed by a private Supabase Storage bucket (`conversation-media`).
- **6 Per-Conversation Accent Themes**: Customize individual chats with 6 accent themes (Blue, Purple, Pink, Green, Orange, Red), persisted per user.
- **Light & Dark Mode**: Switch smoothly between Light and Dark themes with persisted preferences and WCAG AA contrast across all 6 conversation palettes.
- **Responsive Desktop & Mobile UI**: Adaptive split-pane layout on desktop and focused navigation on mobile viewports.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | [Next.js 16.5.0](https://nextjs.org/) (App Router) & [React 19.3.1](https://react.dev/) |
| **Language** | [TypeScript 5](https://www.typescriptlang.org/) |
| **Styling & UI** | [Tailwind CSS v4](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/) (`radix-ui`), [Lucide Icons](https://lucide.dev/), [Sonner](https://sonner.emilkowal.ski/), `next-themes` |
| **Backend & Database** | [Supabase](https://supabase.com/) (PostgreSQL, Row Level Security, Auth, Realtime, Storage) via `@supabase/supabase-js` & `@supabase/ssr` |
| **Validation** | [Zod v4](https://zod.dev/) |
| **Testing** | [Vitest](https://vitest.dev/) (unit) & [Playwright](https://playwright.dev/) (end-to-end) |
| **Hosting** | [Vercel](https://vercel.com/) |

---

## Project Structure

```text
Tsika/
├── docs/
│   ├── changes/                 # CHANGELOG.md, CURRENT_STATUS.md, KNOWN_ISSUES.md, ADRs
│   ├── phase-prompts/           # Phase 01–08 execution guides
│   └── system-blueprint/        # Architecture, schema, RLS, UI, and setup docs
├── src/
│   ├── app/                     # Next.js App Router pages, layouts, and auth callback route
│   ├── components/              # Modular UI (auth, brand, chat, media, settings, ui)
│   ├── hooks/                   # Client hooks (realtime messages, media upload, themes)
│   ├── lib/                     # Supabase clients, Zod schemas, theme definitions, env validation
│   ├── services/                # Data-access layer for auth, profiles, chats, messages, media
│   ├── types/                   # TypeScript database and domain types
│   └── middleware.ts            # Session refresh and onboarding route guard
├── supabase/
│   └── migrations/              # Version-controlled PostgreSQL schema, RLS, RPCs, and storage
├── tests/
│   ├── unit/                    # Vitest unit & validation suites
│   └── e2e/                     # Playwright browser tests
├── .env.example                 # Required public environment variable template
├── next.config.ts               # Next.js configuration
├── package.json                 # Dependencies and npm scripts
├── playwright.config.ts         # Playwright configuration
├── tsconfig.json                # TypeScript configuration
└── vitest.config.ts             # Vitest configuration
```

---

## Running Locally (For Teammates)

Follow these steps to run Tsika locally against the shared Supabase backend using a provided `.env.local` file.

### Prerequisites

- **Node.js** (v20 LTS or newer)
- **npm** (included with Node.js)
- **Git**

### Step 1 — Clone the repository

```bash
git clone https://github.com/Deng1130/Tsika.git
cd Tsika
```

### Step 2 — Install dependencies

```bash
npm install
```

### Step 3 — Add the provided `.env.local` file

Place the `.env.local` file you received in the **project root** (the same folder as `package.json`). It should define the three public environment variables listed in [`.env.example`](./.env.example):

```env
NEXT_PUBLIC_SUPABASE_URL=<shared-supabase-project-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<shared-supabase-anon-key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> [!CAUTION]
> **Never commit `.env.local` to GitHub** or share private keys. `.env.local` is gitignored by default—keep it local to your machine.

### Step 4 — Start the local server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Step 5 — Email Login vs. Google OAuth locally

- **Email & Password**: Signup, login, and password flows work immediately on `http://localhost:3000`.
- **Google OAuth**: Works locally as long as `http://localhost:3000/auth/callback` is whitelisted in the shared Supabase project's **Authentication → URL Configuration → Redirect URLs**.

> Want to self-host your own Supabase project instead? Follow the full setup and deployment guide in [`docs/system-blueprint/10-setup-and-deployment.md`](./docs/system-blueprint/10-setup-and-deployment.md).

---

## Available Scripts

| Command | Script | Description |
| :--- | :--- | :--- |
| `npm run dev` | `next dev` | Start the local Next.js development server on port 3000. |
| `npm run build` | `next build` | Create an optimized production build. |
| `npm run start` | `next start` | Serve the production build locally. |
| `npm run lint` | `eslint` | Run ESLint across the codebase. |
| `npm run typecheck` | `tsc --noEmit` | Run TypeScript type checking without emitting files. |
| `npm test` | `vitest run` | Run all Vitest unit tests once. |
| `npm run test:watch` | `vitest` | Run Vitest in interactive watch mode. |
| `npm run test:e2e` | `playwright test` | Run Playwright end-to-end browser tests. |

---

## Documentation

- **System Blueprint Index**: [`docs/system-blueprint/README.md`](./docs/system-blueprint/README.md) — Architecture, database schema, RLS security rules, UI design system, and deployment guides.
- **Current Project Status**: [`docs/changes/CURRENT_STATUS.md`](./docs/changes/CURRENT_STATUS.md) — Phase-by-phase progress and deployment status.

---

## Troubleshooting

- **Missing `.env.local` or env validation error on startup**: Verify `.env.local` is saved in the project root next to `package.json` and contains `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_SITE_URL=http://localhost:3000`. Restart `npm run dev` after editing `.env.local`.
- **Port 3000 already in use**: Stop the other process using port 3000, or start Next.js on a different port (e.g., `npx next dev -p 3001`) and update `NEXT_PUBLIC_SITE_URL` to match if testing auth redirects.
- **OAuth redirect mismatch**: Ensure `NEXT_PUBLIC_SITE_URL=http://localhost:3000` is set in `.env.local` and `http://localhost:3000/auth/callback` is added to Supabase **Authentication → URL Configuration → Redirect URLs**.
