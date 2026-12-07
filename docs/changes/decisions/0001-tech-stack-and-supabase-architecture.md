# ADR 0001 — Core Tech Stack & Minimal Companion Libraries

- **Status**: Accepted
- **Date**: 2026-12-07
- **Phase**: Phase 01

## Context
Tsika requires a beginner-friendly, full-stack messaging web application using Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Supabase (PostgreSQL, Auth, Realtime, Storage, RLS), GitHub, and Vercel, while avoiding unnecessary backend services or dependency bloat.

## Decision
Use the core mandated stack plus only five well-justified companion libraries:
1. **`@supabase/supabase-js` & `@supabase/ssr`**: Official Supabase SDKs for secure HTTP-only cookie sessions in Next.js App Router, Server Components, and Middleware.
2. **`next-themes`**: Recommended by shadcn/ui to manage Light/Dark mode without hydration mismatches or flash of wrong theme on page reload.
3. **`lucide-react`**: Automatically used by shadcn/ui components; prevents mixing multiple icon packages.
4. **`zod`**: Lightweight runtime schema validation shared across forms, environment variables, and file upload checks.
5. **`vitest` & `@playwright/test`** (devDependencies only): Standard automated unit and browser E2E testing in Phase 08.

## Consequences
- Zero custom backend servers (no Express, Socket.io, Redis, or Prisma).
- Adding any additional runtime library later requires documenting a new ADR and updating `02-system-architecture.md`.
