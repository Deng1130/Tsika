---
description: Permanent project rules and architectural guardrails for the Tsika full-stack messaging application.
---

# Tsika — Antigravity Project Instructions

Welcome to **Tsika**, a full-stack real-time messaging web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, and **Supabase** (PostgreSQL, Auth, Realtime, Storage, RLS), deployed via **GitHub + Vercel**.

The project owner is learning web development and relies on clear, safe, modular code and accurate documentation. **Follow these rules on every task:**

## 1. Documentation-First Navigation
1. **Always start by reading [`docs/system-blueprint/README.md`](docs/system-blueprint/README.md)** and [`docs/changes/CURRENT_STATUS.md`](docs/changes/CURRENT_STATUS.md) before making changes.
2. **Consult only the specific blueprint documents relevant to your task** (use the routing table inside `docs/system-blueprint/README.md`).
3. **Do NOT unnecessarily scan the entire codebase** for routine tasks. Locate target files with targeted searches (`rg`/`grep`) and read only the files relevant to the current task.
4. For multi-step feature or bugfix workflows, activate the `messaging-project-guide` skill at `.agents/skills/messaging-project-guide/SKILL.md`.

## 2. Architectural & Database Discipline
5. **Follow the documented architecture and PostgreSQL schema** in `docs/system-blueprint/03-database-schema.md` and `docs/system-blueprint/04-security-and-rls.md`.
6. **Do NOT make undocumented architectural changes** (no extra backend servers, no unapproved dependencies, no bypassing Supabase RLS with service-role keys in client/UI paths). If a new dependency or schema adjustment is genuinely required, explain why first and document an ADR in `docs/changes/decisions/`.
7. **All database changes must be version-controlled SQL migrations** inside `supabase/migrations/`. Never rely on undocumented manual SQL changes in the Supabase dashboard.
8. **Never expose secrets or private user data**:
   - `SUPABASE_SERVICE_ROLE_KEY` must never appear in `NEXT_PUBLIC_*` variables or client components.
   - Public user search must search `username` only (case-insensitive) and never expose email addresses.
   - Private conversation media must remain in the private `conversation-media` bucket and use authorized signed URLs.

## 3. Modular Code Standards
9. **Keep pages lightweight** (`src/app/**`): route files should wire layouts/data fetching and delegate UI to modular components.
10. **Separate responsibilities cleanly**:
    - UI components live in `src/components/**` (no direct raw SQL or complex Supabase client setup inside components).
    - Database & Supabase queries live in `src/services/**`.
    - Shared client state & realtime subscriptions live in `src/hooks/**`.
    - Input/env validation schemas live in `src/lib/validations/**`.
    - Shared TypeScript entity & DTO types live in `src/types/**`.
    - Auth helpers remain separate from messaging services.
11. **Avoid giant monolithic components and duplicated logic.** Reuse existing UI primitives (`src/components/ui/**`), helpers, and theme tokens.

## 4. Verification & Change Tracking
12. **Verify existing functionality is not broken** after every change (run typecheck, lint, relevant tests, and check affected flows).
13. **Update the blueprint whenever implementation changes affect it** so `docs/system-blueprint/` never drifts from reality.
14. **Record important modifications** in `docs/changes/CHANGELOG.md`, update `docs/changes/CURRENT_STATUS.md`, and log any unresolved bugs or platform limits in `docs/changes/KNOWN_ISSUES.md`. **Never mark unimplemented features as completed.**

## 5. Beginner-Friendly Communication
15. **Explain important technical decisions in plain, beginner-friendly language.** When external setup is needed (Supabase, Google Cloud Console, GitHub, Vercel), provide exact step-by-step instructions.
