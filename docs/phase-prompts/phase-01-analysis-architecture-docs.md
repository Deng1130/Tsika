# Phase 01 — Project Analysis, Architecture and Documentation

> **Status**: Reference Prompt (Completed during initial planning). Use this if you ever need to audit or regenerate Phase 01 planning documentation.

## Copy-Pasteable Prompt

```markdown
# Execute Tsika Phase 01: Project Analysis, Architecture and Documentation

## 1. Phase Title & Objective
**Phase 01 — Project Analysis, Architecture and Documentation**
Objective: Design and document the complete architecture, PostgreSQL schema, Row Level Security (RLS) model, realtime/storage flows, UI design system, beginner setup guide, AI rules (`GEMINI.md` + `SKILL.md`), change logs, and executable phase prompts (Phases 01–08) for **Tsika** without writing premature application code.

**Dependencies**: None (starting phase). Required before Phase 02 can begin.

## 2. Context from the Overall Project
Tsika is a modern, responsive, beginner-friendly full-stack messaging web app built with Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, and Supabase (PostgreSQL, Auth, Realtime, Storage, RLS), deployed via GitHub and Vercel. It supports Email + Google Auth, unique case-insensitive `@username` discovery, private 1:1 chats, group chats with admin roles, real-time messaging, message replies, emoji reactions, 15 MB photo/video sharing, 6 per-conversation accent themes, and Light/Dark mode—with Tsika's own original visual identity.

## 3. Relevant Blueprint Documents to Consult
- `docs/system-blueprint/README.md`
- `docs/system-blueprint/01-project-overview.md` through `11-testing-and-troubleshooting.md`

## 4. Specific Tasks to Accomplish
1. Finalize the Next.js App Router + Supabase system architecture and minimal approved dependency list.
2. Define the normalized 6-table PostgreSQL ERD, constraints, indexes, triggers, and RPCs.
3. Document RLS policies, `SECURITY DEFINER` helpers, column-immutability protections, and Storage bucket rules.
4. Document Auth, Username onboarding/search, Private/Group messaging, Realtime, 15 MB Media upload/signed URLs, UI Design System, and Beginner Setup/Deployment.
5. Create `GEMINI.md`, `.agents/skills/messaging-project-guide/SKILL.md`, `docs/changes/*`, and `docs/phase-prompts/*` (Phases 01–08).

## 5. Technical Implementation Instructions
- Keep documentation clear, structured with Mermaid diagrams and Markdown tables, and explain infrastructure concepts for a beginner developer.
- Resolve standard architectural choices using best practices and record them as ADRs in `docs/changes/decisions/`.

## 6. Database Modifications
- Documentation/specification only in `docs/system-blueprint/03-database-schema.md` and `04-security-and-rls.md`. No live SQL execution or migration files yet.

## 7. Security Considerations
- Ensure `email` is never stored in `public.profiles` or returned in user search.
- Document `SECURITY DEFINER` membership functions to prevent `42P17` RLS recursion.
- Document private `conversation-media` Storage bucket (`public = false`) and 15 MiB (`15,728,640` bytes) backend enforcement.

## 8. Files & Components Expected to Be Created or Modified
- `GEMINI.md`
- `.agents/skills/messaging-project-guide/SKILL.md`
- `docs/system-blueprint/README.md` and `01` through `11`
- `docs/changes/CHANGELOG.md`, `CURRENT_STATUS.md`, `KNOWN_ISSUES.md`, and `decisions/*.md`
- `docs/phase-prompts/README.md` and `phase-01` through `phase-08`

## 9. Testing & Verification Requirements
- Verify every deliverable file exists on disk.
- Verify all cross-links across `GEMINI.md`, `SKILL.md`, `README.md`, and phase prompts match exact filenames.
- Verify zero premature application source code (`src/`, `package.json`) was generated.

## 10. Acceptance Criteria
- [ ] All 11 blueprint files + `README.md` exist and align without contradictions.
- [ ] `GEMINI.md` and `SKILL.md` enforce documentation-first navigation and modular coding rules.
- [ ] All 8 phase prompts exist and contain all 13 required sections.
- [ ] `CURRENT_STATUS.md` accurately marks Phase 01 complete and Phase 02 pending.

## 11. Documentation Updates Required
- Populate initial entries in `docs/changes/CHANGELOG.md`, `CURRENT_STATUS.md`, `KNOWN_ISSUES.md`, and ADRs.

## 12. What Must NOT Be Changed or Built
- Do NOT run `create-next-app` or install npm packages.
- Do NOT generate `src/` application components or SQL migrations yet.
- Do NOT mark Phases 02–08 as completed.

## 13. Completion Report Format
Provide:
1. Summary of finalized architecture and key decisions.
2. Development phase breakdown and dependency order.
3. Risks/limitations documented.
4. Complete list of created/updated documentation files.
5. Verification check results.
6. Exact next step (opening the workspace and running Phase 02).
```
