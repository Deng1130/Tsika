# ADR 0004 — Security-Definer RLS Helpers & Column-Immutability Triggers

- **Status**: Accepted
- **Date**: 2026-12-07
- **Phase**: Phase 01

## Context
Two classic PostgreSQL RLS pitfalls affect chat applications:
1. Writing a `conversation_members` RLS policy that subqueries `conversation_members` causes PostgreSQL infinite recursion (`42P17`).
2. Allowing a user to `UPDATE` their own `conversation_members` row (for `last_read_at`) or a `conversations`/`messages` row can accidentally allow modifying protected columns like `role`, `type`, or `sender_id` unless column writes are guarded.

## Decision
1. Implement `SECURITY DEFINER` helper functions (`is_conversation_member`, `is_conversation_admin`, `is_conversation_owner`) with `SET search_path = public` so RLS policies check membership without triggering recursive policy evaluation.
2. Add a `BEFORE UPDATE` trigger (`protect_immutable_columns()`) plus dedicated RPCs (`mark_conversation_read`, `update_member_role`) so clients cannot elevate their own `role` or tamper with `sender_id`, `conversation_id`, `type`, or `direct_pair_key`.

## Consequences
- Eliminates `42P17` recursion errors and column-escalation vulnerabilities at the database layer.
- All helper functions and triggers are defined cleanly in versioned `supabase/migrations/*.sql` files.
