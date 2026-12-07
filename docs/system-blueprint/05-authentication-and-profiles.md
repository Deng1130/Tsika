# 05 — Authentication, User Profiles & Username System

## 1. Authentication Flows

Tsika uses **Supabase Auth** (`@supabase/ssr`) with HTTP-only/secure cookie sessions refreshed by `src/middleware.ts`.

### A. Email & Password Signup / Login
1. **Signup (`/signup`)**: User provides `email`, `password`, `username`, and optional `display_name`.
   - Client validates username format (`^[a-zA-Z0-9_]{3,24}$`) and calls `check_username_available(username)` RPC for instant feedback (returns only `true`/`false`).
   - Calls `supabase.auth.signUp({ email, password, options: { data: { username, display_name } } })`.
   - `handle_new_user()` trigger creates `public.profiles` row; unique index on `lower(username)` guarantees no race condition duplicates.
   - **Email Confirmation Behavior**: If Supabase "Confirm email" is enabled in production, `/signup` shows a clear "Check your inbox to verify your email" confirmation state; if disabled for local testing, Supabase returns an active session and redirects immediately to `/chat`. Both modes are supported cleanly.
2. **Login (`/login`)**: Email + password via `supabase.auth.signInWithPassword`.
3. **Forgot / Reset Password (`/forgot-password`, `/reset-password`)**:
   - `supabase.auth.resetPasswordForEmail(email, { redirectTo: '${SITE_URL}/auth/callback?next=/reset-password' })`.
   - Callback exchanges the PKCE code for a session and sends the user to `/reset-password` to call `supabase.auth.updateUser({ password })`.
4. **Logout**: Calls `supabase.auth.signOut()` and redirects to `/login`.

### B. Google OAuth + Mandatory Username Onboarding Gate

```mermaid
sequenceDiagram
    actor User
    participant Next as Next.js App / Middleware
    participant SupaAuth as Supabase Auth + Google
    participant DB as PostgreSQL (profiles)

    User->>Next: Click "Continue with Google"
    Next->>SupaAuth: signInWithOAuth(provider: 'google', redirectTo: /auth/callback)
    SupaAuth-->>User: Google Consent Screen
    User->>SupaAuth: Approves Google Login
    SupaAuth->>Next: Redirects to /auth/callback?code=...
    Next->>SupaAuth: exchangeCodeForSession(code)
    SupaAuth->>DB: Trigger creates profile (username = NULL, display_name = Google name)
    Next->>DB: Check profiles.username for user.id
    alt username IS NULL
        Next-->>User: Redirect to /onboarding/username (cannot access /chat yet)
        User->>DB: Submits unique username
        DB-->>Next: Profile updated
        Next-->>User: Redirect to /chat
    else username already set
        Next-->>User: Redirect to /chat
    end
```

**Why this matters**: Google email addresses are **never** copied into `username`, preventing private email leakage and ensuring every user explicitly chooses a public `@username`.

## 2. Username Rules & Profile Fields

| Field | Rules | Publicly Visible? |
| :--- | :--- | :--- |
| `username` | Required before chat access; 3–24 chars; `a-z`, `A-Z`, `0-9`, `_`; **case-insensitive unique**; editable later with uniqueness validation. | Yes |
| `display_name` | Optional friendly name (1–50 chars); separate from `username`; can contain spaces/emojis and does not need to be unique. | Yes |
| `avatar_url` | Optional profile image stored in `avatars` bucket (`{user_id}/avatar.{ext}`). | Yes |
| `created_at` | Account creation timestamp. | Yes |
| `email` | Stored strictly inside `auth.users` (Supabase private auth schema). | **Never** |

## 3. Username-Only Discovery

- Users find people via the **New Chat / Search Users** input using `search_users_by_username(query)`.
- Minimum query length: **2 characters** (debounced 300 ms).
- Matches **only** `profiles.username ILIKE trimmed_query || '%'` (or substring if >= 3 chars, never `display_name` and never `email`).
- Maximum 20 results returned per search.
