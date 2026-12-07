# Phase 02 — Project Initialization and Infrastructure Setup

**Dependencies**: Requires **Phase 01** to be complete. Must pass before starting **Phase 03**.

## Copy-Pasteable Prompt

```markdown
# Execute Tsika Phase 02: Project Initialization and Infrastructure Setup

## 1. Phase Title & Objective
**Phase 02 — Project Initialization and Infrastructure Setup**
Objective: Initialize the Next.js (App Router, TypeScript, Tailwind CSS) project inside the `tsika` workspace, install shadcn/ui and the approved companion packages, set up clean Supabase client/server/middleware helpers, initialize the `supabase/` CLI folder, and verify the app builds and runs cleanly alongside beginner-friendly Supabase/GitHub/Vercel setup guidance.

**Dependencies**: Phase 01 must be complete. Phase 03 depends on this phase.

## 2. Context from the Overall Project
We are building **Tsika**, a responsive real-time messaging web app with Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, and Supabase, deployed via GitHub + Vercel. The project owner is a beginner and relies on modular code, strict adherence to the System Blueprint, and step-by-step instructions whenever external dashboard configuration is needed.

## 3. Relevant Blueprint Documents to Consult
Before making changes, read:
1. `GEMINI.md` and `.agents/skills/messaging-project-guide/SKILL.md`
2. `docs/system-blueprint/README.md`
3. `docs/changes/CURRENT_STATUS.md`
4. `docs/system-blueprint/02-system-architecture.md`
5. `docs/system-blueprint/08-ui-design-system.md` (for `ThemeProvider` & font baseline)
6. `docs/system-blueprint/10-setup-and-deployment.md`

Do NOT read unrelated feature blueprints (`06`, `07`) unless needed.

## 4. Specific Tasks to Accomplish
1. Scaffold Next.js (App Router, TypeScript, Tailwind CSS, ESLint, `src/` directory, `@/*` import alias) inside the current `tsika` root without overwriting `docs/`, `GEMINI.md`, or `.agents/`.
2. Install approved dependencies: `@supabase/supabase-js`, `@supabase/ssr`, `next-themes`, `zod`, `lucide-react`.
3. Initialize `shadcn/ui` and add foundational primitives (`button`, `input`, `card`, `label`, `sonner` or `toast`, `avatar`, `skeleton`).
4. Create `src/lib/env.ts` (Zod-validated public environment variables) and `.env.example`.
5. Create `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, and `src/lib/supabase/middleware.ts` plus root `src/middleware.ts` (session refresh placeholder ready for Phase 03 routes).
6. Create Tsika's original brand shell: `src/components/brand/TsikaLogo.tsx`, `src/components/brand/ThemeProvider.tsx`, `src/components/brand/ThemeModeToggle.tsx`, and a clean landing/status `src/app/page.tsx` using `Plus Jakarta Sans` / `Geist` fonts and Light/Dark CSS variables.
7. Initialize `supabase/config.toml` (`npx supabase init`) and create `package.json` scripts (`typecheck`, `lint`, `build`).
8. Verify `.gitignore` protects `.env*` (except `.env.example`) and guide the user through creating their Supabase project, `.env.local`, and initial GitHub repository if not yet linked.

## 5. Technical Implementation Instructions
- Use `@supabase/ssr` (`createBrowserClient` and `createServerClient` with Next.js `cookies()` async API).
- Ensure `src/app/layout.tsx` sets `suppressHydrationWarning` on `<html>` and wraps children in `ThemeProvider` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`).
- Keep `src/app/page.tsx` clean and lightweight; do not implement login/chat UI yet.
- If `npx create-next-app` refuses a non-empty directory, scaffold into a temp subfolder and move app files cleanly into `tsika/`, preserving `GEMINI.md`, `.agents/`, and `docs/`.

## 6. Database Modifications
- Initialize `supabase/` directory (`npx supabase init`), but do **not** create feature tables yet (tables begin in Phase 03/04).

## 7. Security Considerations
- `.gitignore` MUST ignore `.env`, `.env.local`, `.env.*.local`.
- `src/lib/env.ts` must ONLY expose `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_SITE_URL`.
- Never place `SUPABASE_SERVICE_ROLE_KEY` in `NEXT_PUBLIC_*` or client files.

## 8. Files & Components Expected to Be Created or Modified
- `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `.gitignore`, `.env.example`
- `supabase/config.toml`
- `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`
- `src/middleware.ts`
- `src/lib/env.ts`, `src/lib/utils.ts`
- `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`
- `src/components/ui/*`, `src/components/brand/TsikaLogo.tsx`, `src/components/brand/ThemeProvider.tsx`, `src/components/brand/ThemeModeToggle.tsx`

## 9. Testing & Verification Requirements
- Run `npm run typecheck` -> must pass with 0 errors.
- Run `npm run lint` -> must pass with 0 errors.
- Run `npm run build` -> must succeed cleanly (note: handle missing `.env.local` gracefully during build check or verify with placeholder env values if user hasn't created Supabase yet, without committing secrets).
- Visually verify Light/Dark toggle and Tsika landing page render cleanly at `http://localhost:3000`.

## 10. Acceptance Criteria
- [ ] Next.js App Router + TypeScript + Tailwind + shadcn/ui build cleanly.
- [ ] Supabase browser, server, and middleware clients follow `@supabase/ssr` official patterns.
- [ ] `.env.example` exists and `.gitignore` blocks real `.env.local` files.
- [ ] Light/Dark toggle works with zero hydration warnings.
- [ ] User has clear step-by-step instructions to create their Supabase project, populate `.env.local`, and push to GitHub/Vercel.

## 11. Documentation Updates Required
- Update `docs/changes/CHANGELOG.md` with Phase 02 files and checks run.
- Update `docs/changes/CURRENT_STATUS.md` (mark Phase 02 complete only if verified, or note pending external `.env.local` setup if waiting on user).
- Update `docs/system-blueprint/02-system-architecture.md` or `09-routes-and-components.md` if any generated config filenames differ (e.g., Tailwind v4 CSS setup vs `tailwind.config.ts`).

## 12. What Must NOT Be Changed or Built
- Do NOT implement signup/login forms, OAuth callbacks, database tables (`profiles`, `conversations`, `messages`), or chat UI in this phase.
- Do NOT install unapproved packages (Express, Prisma, Redux, etc.).
- Do NOT commit or hardcode real Supabase keys in code or documentation.

## 13. Completion Report Format
Report:
1. Summary of initialized infrastructure (plain-English explanation).
2. Files created/modified.
3. Exact commands run (`typecheck`, `lint`, `build`) and observed results.
4. Step-by-step manual instructions for the user (Supabase project creation, `.env.local`, GitHub push, Vercel link).
5. Documentation updates made and readiness for Phase 03.
```
