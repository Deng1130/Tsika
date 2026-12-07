# Phase 08 — Testing, Security Audit, Deployment and Final Documentation

**Dependencies**: Requires **Phase 07** to be complete. Final phase before production launch.

## Copy-Pasteable Prompt

```markdown
# Execute Tsika Phase 08: Testing, Security Audit, Deployment and Final Documentation

## 1. Phase Title & Objective
**Phase 08 — Testing, Security Audit, Deployment and Final Documentation**
Objective: Build and execute the automated testing suite (Vitest unit tests + Playwright E2E + RLS/Storage security verification), audit all 10 security requirements and 15 functional test areas, deploy Tsika to production via GitHub + Vercel + Supabase, and synchronize every blueprint and change document to match the final shipped system.

**Dependencies**: Phase 07 must be complete.

## 2. Context from the Overall Project
All features of Tsika are implemented. Before declaring the project production-ready for a beginner maintainer, we must verify everything systematically with automated tests, attempt adversarial RLS/Storage checks, deploy cleanly to Vercel, and ensure the System Blueprint reflects reality 100%.

## 3. Relevant Blueprint Documents to Consult
1. `GEMINI.md` and `.agents/skills/messaging-project-guide/SKILL.md`
2. `docs/system-blueprint/README.md` & `docs/changes/CURRENT_STATUS.md`
3. `docs/system-blueprint/04-security-and-rls.md`
4. `docs/system-blueprint/10-setup-and-deployment.md`
5. `docs/system-blueprint/11-testing-and-troubleshooting.md`

## 4. Specific Tasks to Accomplish
1. Install devDependencies (`vitest`, `@playwright/test`) and configure `vitest.config.ts`, `playwright.config.ts`, and `npm test` / `npm run test:e2e` scripts.
2. Write unit/integration tests in `tests/unit/` covering:
   - Auth, username regex/case-insensitive validation, and search sanitization.
   - Message & reply validation schemas.
   - Media 15 MB (`15,728,640` bytes) boundary & allowed MIME type validation.
   - Reaction aggregation/toggle logic and 6-theme token definitions.
3. Write Playwright E2E specs in `tests/e2e/` covering:
   - Auth redirects, Light/Dark mode persistence, responsive desktop vs. mobile navigation, and (using test credentials/env when configured) signup/login, username search, 1:1 & group messaging, replies, reactions, 15 MB media validation, and per-conversation themes.
4. Run a full **Security & RLS Audit** (code scan + live Supabase API/SQL checks):
   - Confirm `SUPABASE_SERVICE_ROLE_KEY` does not exist anywhere in `src/` or `NEXT_PUBLIC_*`.
   - Confirm `public.profiles` exposes zero email addresses.
   - Verify all 10 security rules in `04-security-and-rls.md` (non-member read isolation, sender spoofing blocked, role self-promotion blocked, cross-conversation reply blocked, private `conversation-media` 403 for non-members).
5. Guide the user step-by-step through final production deployment:
   - Pushing all Supabase migrations (`npx supabase db push`).
   - Pushing final verified code to GitHub.
   - Configuring Vercel Environment Variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`).
   - Updating Supabase Redirect URLs & Google OAuth origins for the live `*.vercel.app` domain.
   - Smoke-testing the live production URL.
6. Final Blueprint & Change Docs Sync:
   - Audit all files in `docs/system-blueprint/` against actual codebase (`src/` and `supabase/migrations/`).
   - Update `CHANGELOG.md`, `CURRENT_STATUS.md` (all 8 phases Complete), and `KNOWN_ISSUES.md`.

## 5. Technical Implementation Instructions
- Keep test accounts and credentials strictly in `.env.test.local` (gitignored), never committed to GitHub.
- Do not relax assertions or skip security checks to make a test pass; fix the underlying bug instead.
- If any Playwright E2E test requires live Supabase test accounts that aren't configured yet, report the exact scope clearly (which unit tests ran offline vs. which E2E/production checks ran against live Supabase/Vercel).

## 6. Database Modifications
- Only add a fix migration if the security audit uncovers a missing RLS check, index, or constraint. All changes must stay in `supabase/migrations/`.

## 7. Security Considerations
- Verify every single item in Master Prompt Section 5 (10 security requirements) and Section 11 (15 testing areas).
- Verify Vercel build logs and client JS bundle contain zero secret keys.

## 8. Files & Components Expected to Be Created or Modified
- `package.json`, `vitest.config.ts`, `playwright.config.ts`
- `tests/unit/*.test.ts`
- `tests/e2e/*.spec.ts`
- Any targeted bugfix files uncovered during audit
- `docs/changes/CHANGELOG.md`, `CURRENT_STATUS.md`, `KNOWN_ISSUES.md`, and any synced `docs/system-blueprint/*.md` files

## 9. Testing & Verification Requirements
- `npm run typecheck` -> pass
- `npm run lint` -> pass
- `npm run build` -> pass
- `npm test` (Vitest) -> all tests pass
- `npm run test:e2e` (Playwright) -> all configured specs pass
- Live production smoke test on Vercel covering Desktop + Mobile, Email/Google Auth, 1:1 & Group Chat, Replies, Reactions, Media Upload, Themes, and Light/Dark mode.

## 10. Acceptance Criteria
- [ ] All 15 testing areas verified and passing.
- [ ] All 10 RLS/Storage/Secret security rules verified against live Supabase.
- [ ] Production app live and verified on Vercel with automatic GitHub deploys active.
- [ ] `docs/system-blueprint/` and `docs/changes/` accurately match the final shipped codebase.

## 11. Documentation Updates Required
- Finalize `docs/changes/CHANGELOG.md`, `CURRENT_STATUS.md`, `KNOWN_ISSUES.md`, and sync `docs/system-blueprint/*.md`.

## 12. What Must NOT Be Changed or Built
- Do NOT commit `.env.local` or `.env.test.local` to GitHub.
- Do NOT introduce undocumented backend services or bypass RLS.
- Do NOT claim any unrun test or undeployed check as passed.

## 13. Completion Report Format
Report:
1. Summary of automated test coverage and observed pass/fail counts.
2. Security & RLS audit verification results (all 10 rules).
3. Production deployment verification (GitHub, Supabase migrations, Vercel URL).
4. Final blueprint & documentation sync summary.
5. Any remaining known limitations or optional post-V1 ideas.
```
