# Known Issues, Platform Limits & Workarounds

This file tracks unresolved bugs, known technical constraints, and deliberate platform workarounds. Remove items only after they are verified resolved.

---

## Active Platform Constraints & Design Workarounds

### 1. Vercel Serverless 4.5 MB Payload Limit vs. 15 MB Media Requirement
- **Impact**: Any file upload routed through a Next.js API Route Handler or Server Action on Vercel fails with `413 Content Too Large` above 4.5 MB.
- **Workaround / Solution**: All photo and video uploads (`<= 15 MB`) go **directly from the browser to Supabase Storage** using the user's authenticated JWT and Storage RLS policies (`07-storage-and-media.md`). Next.js servers never proxy media bytes.

### 2. Supabase Storage `fetch()` Does Not Report Upload Progress
- **Impact**: `supabase.storage.from(...).upload(...)` does not emit progress percentage events.
- **Workaround / Solution**: `media.service.ts` (Phase 06) will use `XMLHttpRequest` (`xhr.upload.onprogress`) or Supabase's TUS endpoint directly with the active session token so users see accurate `0–100%` progress and can cancel uploads.

### 3. Signed URL Expiration on Idle Tabs
- **Impact**: Signed URLs for private `conversation-media` expire after 1 hour (`3600` seconds). If a user leaves a browser tab open for > 1 hour and scrolls back to an older image/video, the expired link may return `400/403`.
- **Workaround / Solution**: `MessageMediaViewer` attaches an `onError` handler that requests a fresh signed URL once for that `media_path` while the user remains authenticated and a member.

### 4. Supabase Free Tier Project Pausing
- **Impact**: Free-tier Supabase projects pause automatically after 7 days of zero API activity.
- **Workaround / Solution**: Documented in `10-setup-and-deployment.md` — unpause from the Supabase Dashboard (~1–2 minutes) if returning after a break.

### 5. Next.js 16 `middleware.ts` Deprecation Warning (`proxy.ts`)
- **Impact**: Next.js `16.5.0` emits a build warning: `The "middleware" file convention is deprecated. Please use "proxy" instead.`
- **Status / Workaround**: `src/middleware.ts` still builds and runs cleanly as `ƒ Proxy (Middleware)` in Next.js 16.5.0. Kept as `src/middleware.ts` in Phase 02 to match blueprint specs; can be renamed to `src/proxy.ts` (`export function proxy`) in a future cleanup if desired.

---

## Open Application Bugs
*None — `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` (20/20 Vitest unit tests), and `npm run test:e2e` (8/8 public/auth-guard Playwright tests across desktop & mobile) all pass. Authenticated E2E tests in `tests/e2e/authenticated-chat.spec.ts` skip automatically until `TEST_USER_A_EMAIL` and `TEST_USER_A_PASSWORD` are configured in `.env.test.local`, and `playwright.config.ts` uses local Google Chrome (`channel: "chrome"`).*
