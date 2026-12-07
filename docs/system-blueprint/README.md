# Tsika System Blueprint

Welcome to the **Tsika System Blueprint** — the single source of truth for Tsika's architecture, database schema, security rules, user flows, UI design system, and operations.

> [!IMPORTANT]
> **Always read this index first**, then open **only** the specific document(s) needed for your current task. Whenever code or database decisions change, update the matching blueprint file in the same commit/turn.

## Quick Routing Table (Which Doc Do I Read?)

| If your task involves... | Read this document |
| :--- | :--- |
| Product scope, features, non-goals, glossary | [`01-project-overview.md`](./01-project-overview.md) |
| Folder structure, Next.js + Supabase topology, approved packages, phases | [`02-system-architecture.md`](./02-system-architecture.md) |
| Tables, columns, foreign keys, indexes, triggers, RPCs | [`03-database-schema.md`](./03-database-schema.md) |
| Row Level Security (RLS), permissions, threat model, secret handling | [`04-security-and-rls.md`](./04-security-and-rls.md) |
| Email/Google Auth, session persistence, password reset, username search & onboarding | [`05-authentication-and-profiles.md`](./05-authentication-and-profiles.md) |
| 1:1 & group chats, pagination, replies, emoji reactions, Supabase Realtime | [`06-messaging-and-realtime.md`](./06-messaging-and-realtime.md) |
| 15 MB photo/video uploads, MIME rules, private Storage bucket, signed URLs | [`07-storage-and-media.md`](./07-storage-and-media.md) |
| Tsika brand identity, 6 accent themes, Light/Dark mode, responsive UI | [`08-ui-design-system.md`](./08-ui-design-system.md) |
| App Router routes, page map, component map, hooks/services boundaries | [`09-routes-and-components.md`](./09-routes-and-components.md) |
| Beginner guide: Supabase, Google OAuth, GitHub, Vercel, env vars, migrations | [`10-setup-and-deployment.md`](./10-setup-and-deployment.md) |
| Test strategy, phase checklists, troubleshooting runbooks | [`11-testing-and-troubleshooting.md`](./11-testing-and-troubleshooting.md) |

## Related Project Documentation

- **Live Project Status**: [`../changes/CURRENT_STATUS.md`](../changes/CURRENT_STATUS.md)
- **Change Log**: [`../changes/CHANGELOG.md`](../changes/CHANGELOG.md)
- **Known Issues & Limits**: [`../changes/KNOWN_ISSUES.md`](../changes/KNOWN_ISSUES.md)
- **Architecture Decision Records**: [`../changes/decisions/`](../changes/decisions/)
- **Executable Phase Prompts (Phases 01–08)**: [`../phase-prompts/`](../phase-prompts/)
- **AI Project Rules**: [`../../GEMINI.md`](../../GEMINI.md)
- **AI Workflow Skill**: [`../../.agents/skills/messaging-project-guide/SKILL.md`](../../.agents/skills/messaging-project-guide/SKILL.md)

## High-Level System Map

```mermaid
flowchart LR
    User["User Browser (Desktop / Mobile)"]
    Vercel["Vercel Hosting (Next.js App Router)"]
    SupaAuth["Supabase Auth (Email + Google OAuth)"]
    SupaDB["Supabase PostgreSQL + RLS"]
    SupaRT["Supabase Realtime"]
    SupaStore["Supabase Storage (Private Media + Avatars)"]

    User <-->|"HTTPS (SSR + Client)"| Vercel
    User <-->|"Auth Tokens"| SupaAuth
    User <-->|"WebSocket Changes"| SupaRT
    User <-->|"Direct Upload / Signed Read"| SupaStore
    Vercel <-->|"SSR Queries & RPCs"| SupaDB
    SupaRT --> SupaDB
```
