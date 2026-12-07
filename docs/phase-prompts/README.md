# Tsika Development Phase Prompts

Each Markdown file in this folder contains a **complete, copy-pasteable prompt** designed to be run in a dedicated Antigravity conversation.

## How to Use These Prompts
1. Confirm the previous phase is marked **Completed** in [`../changes/CURRENT_STATUS.md`](../changes/CURRENT_STATUS.md) and all its acceptance criteria passed.
2. Open the `tsika` folder as your active workspace in Antigravity.
3. Open the next phase prompt file below, copy the prompt block inside, and paste it into a new Antigravity conversation.
4. When a phase requires external setup (Supabase, Google Cloud Console, GitHub, Vercel), follow the step-by-step instructions the agent gives you (or [`../system-blueprint/10-setup-and-deployment.md`](../system-blueprint/10-setup-and-deployment.md)).

## Phase Dependency Graph

```mermaid
flowchart LR
    P1["Phase 01: Planning & Docs"] --> P2["Phase 02: Init & Infrastructure"]
    P2 --> P3["Phase 03: Auth, Profiles & Usernames"]
    P3 --> P4["Phase 04: Conversations & Group Admin"]
    P4 --> P5["Phase 05: Realtime, Replies & Reactions"]
    P5 --> P6["Phase 06: 15 MB Photo & Video Sharing"]
    P6 --> P7["Phase 07: Themes, Dark Mode & UI Polish"]
    P7 --> P8["Phase 08: Tests, Security Audit & Deploy"]
```

| Phase | File | Must Be Completed Before |
| :-: | :--- | :--- |
| **01** | [`phase-01-analysis-architecture-docs.md`](./phase-01-analysis-architecture-docs.md) | Phase 02 |
| **02** | [`phase-02-project-init-infrastructure.md`](./phase-02-project-init-infrastructure.md) | Phase 03 |
| **03** | [`phase-03-auth-profiles-usernames.md`](./phase-03-auth-profiles-usernames.md) | Phase 04 |
| **04** | [`phase-04-conversations-database-foundation.md`](./phase-04-conversations-database-foundation.md) | Phase 05 |
| **05** | [`phase-05-realtime-messaging-replies-reactions.md`](./phase-05-realtime-messaging-replies-reactions.md) | Phase 06 |
| **06** | [`phase-06-photo-video-sharing.md`](./phase-06-photo-video-sharing.md) | Phase 07 |
| **07** | [`phase-07-themes-dark-mode-ui-refinement.md`](./phase-07-themes-dark-mode-ui-refinement.md) | Phase 08 |
| **08** | [`phase-08-testing-security-audit-deployment.md`](./phase-08-testing-security-audit-deployment.md) | Production Launch |
