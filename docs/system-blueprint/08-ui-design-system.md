# 08 — UI Design System, Brand Identity & Themes

## 1. Original Tsika Brand Identity

Tsika must feel as fast, intuitive, and welcoming as top messaging apps **without** copying Facebook Messenger's logo, blue color palette, icons, or exact layout chrome.

- **Name & Mark**: **Tsika** — paired with a custom inline SVG geometric emblem (two overlapping rounded speech-bubble arcs forming a subtle spark/T motif), never a lightning bolt inside a circle.
- **Typography**: Clean geometric sans-serif (`Plus Jakarta Sans` or `Geist` via `next/font/google`) for crisp readability in dense message threads, plus monospace (`Geist Mono`) for `@username` handles where helpful.
- **Surface Philosophy**:
  - **Light Mode**: Crisp warm-neutral canvas (`#F8FAFC` app backdrop, `#FFFFFF` thread surface, `#F1F5F9` incoming bubbles, subtle `1px` borders `#E2E8F0`).
  - **Dark Mode**: Deep slate surfaces (`#0B0F17` app backdrop, `#111827` thread surface, `#1E293B` incoming bubbles, `#1F2937` borders) — avoids harsh pure `#000000` contrast glare.

---

## 2. Light & Dark Mode Architecture

- Implemented with **`next-themes`** (`ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange`).
- Preference persists automatically in `localStorage` across page reloads and browser restarts.
- A dedicated Light/Dark toggle button appears in:
  1. Sidebar header / user menu (in `/chat`)
  2. Auth pages top-right corner (so login/signup also respect light/dark mode)
- All components use semantic Tailwind / shadcn CSS variables (`bg-background`, `text-foreground`, `bg-card`, `border-border`, `bg-muted`, `text-muted-foreground`) so no component hardcodes light-only colors.

---

## 3. Six Per-Conversation Accent Themes

Each conversation has an individual accent theme stored per `(conversation_id, user_id)` in `public.conversation_preferences`. Changing a theme affects:
- Outgoing message bubbles (`--chat-bubble-own`, `--chat-bubble-own-text`)
- Active send button & composer focus ring (`--chat-accent`, `--chat-ring`)
- Active conversation highlight indicator in the sidebar (when that conversation is selected)
- Interactive accent badges/links inside that chat header & reply highlight bar

### Theme Token Specification (WCAG AA Verified >= 4.5:1 Contrast)

| Theme Key | Label | Light Mode Bubble (`bg` / `text`) | Dark Mode Bubble (`bg` / `text`) | Accent Swatch |
| :--- | :--- | :--- | :--- | :--- |
| `blue` | **Cobalt Blue** *(default)* | `#2563EB` / `#FFFFFF` (5.17:1) | `#1D4ED8` / `#FFFFFF` (6.70:1) | `#2563EB` |
| `purple` | **Royal Violet** | `#7C3AED` / `#FFFFFF` (5.70:1) | `#6D28D9` / `#FFFFFF` (7.12:1) | `#7C3AED` |
| `pink` | **Berry Rose** | `#DB2777` / `#FFFFFF` (4.63:1) | `#BE185D` / `#FFFFFF` (6.15:1) | `#DB2777` |
| `green` | **Emerald Mint** | `#047857` / `#FFFFFF` (5.48:1) | `#065F46` / `#FFFFFF` (7.68:1) | `#059669` |
| `orange` | **Amber Flame** | `#C2410C` / `#FFFFFF` (5.18:1) | `#9A3412` / `#FFFFFF` (7.45:1) | `#EA580C` |
| `red` | **Crimson Coral** | `#DC2626` / `#FFFFFF` (4.83:1) | `#B91C1C` / `#FFFFFF` (6.47:1) | `#DC2626` |

> [!TIP]
> Notice why Light Mode uses `#047857` (Emerald 700) and `#C2410C` (Orange 700) instead of bright `#22C55E` or `#F97316` with white text: bright green and bright orange fail WCAG AA contrast with white text! Using deep 600–700 shades guarantees crisp readability in both Light and Dark mode.

### How Themes Are Applied Without Flicker
- `src/lib/themes.ts` maps `ConversationTheme` (`'blue' | 'purple' | 'pink' | 'green' | 'orange' | 'red'`) to CSS variable objects and `data-chat-theme="<theme>"` attribute on the `<ChatShell>` container.
- Updating a theme in Conversation Settings performs an **optimistic UI update** immediately and persists via `upsertConversationTheme(conversationId, theme)`.
- In group chats, themes are **per-user** (`conversation_preferences` PK = `(conversation_id, user_id)`), so Alice can use Purple while Bob uses Green in the same group.

---

## 4. Responsive Layout Specification

### Desktop & Tablet (`md` >= 768px)
- **2-Pane Persistent Split View**:
  - **Left Sidebar (`320px–360px`)**: Tsika logo, user profile pill, Dark/Light toggle, **New Chat / Search `@username`** button, **New Group** button, scrollable conversation list (ordered by `last_message_at DESC`).
  - **Right Main Panel (`flex-1`)**: Active conversation header (avatar, title/@username, theme & details drawer trigger), scrollable message timeline, reply quote banner, composer bar (media picker + text input + send button).
  - **Collapsible Right Drawer (`320px`, `Sheet` on smaller screens)**: Conversation Settings (6-theme picker, group name/avatar editor, participant list & admin controls).

### Mobile (`< 768px`)
- **Single-Pane Navigation Pattern**:
  - `/chat` renders **only** the Conversation List full-screen.
  - Tapping a conversation navigates to `/chat/[conversationId]`, rendering **only** the Chat Thread full-screen with a prominent `<- Back` button in the header returning to `/chat`.
  - Conversation Settings & Group Info open in a slide-over `Sheet`/dialog so the chat screen never feels cramped.
  - Composer respects mobile virtual keyboards and `100dvh` (`h-dvh`) viewport sizing so the input bar stays visible without awkward double-scrolling.
