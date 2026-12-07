# 10 — Beginner Setup, Migrations & Deployment Guide

This guide assumes **zero prior experience** with servers, databases, or cloud dashboards. Follow each section in order during **Phase 02** and **Phase 08**.

---

## 1. Prerequisites on Your Computer

1. **Node.js (v20 LTS or newer)**: Download from [nodejs.org](https://nodejs.org/) and run the installer. Verify in Terminal: `node -v` and `npm -v`.
2. **Git**: On macOS, run `git --version` in Terminal (install Xcode Command Line Tools if prompted).
3. **GitHub Account**: Free account at [github.com](https://github.com/).
4. **Supabase Account**: Free account at [supabase.com](https://supabase.com/).
5. **Vercel Account**: Free account at [vercel.com](https://vercel.com/) (sign in with GitHub so connecting repos is one click).
6. **Google Cloud Account** (for Google Login): Same Google account you already use, via [console.cloud.google.com](https://console.cloud.google.com/).

---

## 2. Create Your Supabase Project

1. Sign in to [supabase.com/dashboard](https://supabase.com/dashboard) and click **New Project**.
2. Choose your organization, enter **Project Name**: `tsika`, choose a strong **Database Password** (save it in a password manager — **never** paste it into chat or GitHub), select the region closest to you, and click **Create new project**.
3. Wait 1–2 minutes until the project is ready.
4. Go to **Project Settings** (gear icon) -> **API** (or **Data API** / **API Keys**) and note:
   - **Project URL** -> this becomes `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** -> this becomes `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - *(Keep `service_role` secret — Tsika's normal app does NOT even need it in `.env.local`!)*

---

## 3. Configure Environment Variables Locally (`.env.local`)

1. Copy `.env.example` to `.env.local` in the root of your `tsika` folder.
2. Fill in:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```
3. **CRITICAL SAFETY RULE**: `.gitignore` already ignores `.env*` (except `.env.example`). **Never commit `.env.local` or paste secret keys into GitHub.**

---

## 4. Configure Supabase Authentication (Email + Google OAuth)

### A. Email Authentication & Redirect URLs
1. In Supabase Dashboard, go to **Authentication** -> **Providers** -> **Email** and confirm **Enable Email provider** is ON.
   - *Beginner Tip*: During local Phase 03 testing, you can temporarily toggle **Confirm email** OFF if you want instant signup without checking an inbox, then turn it ON before production launch.
2. Go to **Authentication** -> **URL Configuration**:
   - **Site URL**: `http://localhost:3000` (update to your `https://your-app.vercel.app` URL in Phase 08).
   - **Redirect URLs**: Click **Add URL** and add:
     - `http://localhost:3000/auth/callback`
     - `http://localhost:3000/**`
     - *(Later in Phase 08, also add `https://your-app.vercel.app/auth/callback` and `https://*.vercel.app/auth/callback` for preview deploys).*

### B. Google OAuth Setup (Google Cloud Console -> Supabase)
1. In Supabase Dashboard -> **Authentication** -> **Providers** -> **Google**, copy the **Callback URL (for OAuth)** shown by Supabase (looks like `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`).
2. Open [Google Cloud Console](https://console.cloud.google.com/) and create a new project named `Tsika`.
3. Go to **Google Auth Platform** (or **APIs & Services** -> **OAuth consent screen**):
   - Choose **External**, fill in App name (`Tsika`), User support email, and Developer contact email, and save.
   - Under **Audience** / **Test users**, add your own Gmail address while in Testing mode (or publish to Production when ready).
4. Go to **Clients** (or **Credentials**) -> **Create Credentials** -> **OAuth client ID**:
   - Application type: **Web application**
   - Name: `Tsika Web`
   - **Authorized JavaScript origins**: `http://localhost:3000` (and later `https://your-app.vercel.app`)
   - **Authorized redirect URIs**: Paste the Supabase Callback URL (`https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`)
5. Copy the generated **Client ID** and **Client Secret**.
6. Back in Supabase Dashboard -> **Authentication** -> **Providers** -> **Google**:
   - Toggle **Enable Sign in with Google** ON.
   - Paste **Client ID** and **Client Secret** and click **Save**.

---

## 5. Run Version-Controlled Database & Storage Migrations

All tables, RLS policies, triggers, RPCs, Realtime publications, and Storage buckets live in `supabase/migrations/`.

1. Install Supabase CLI locally or run via `npx supabase`:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```
   *(Enter the database password you saved in Step 2 when prompted.)*
2. Push all repository migrations to your linked remote Supabase database:
   ```bash
   npx supabase db push --remote
   ```
3. Verify in Supabase Dashboard:
   - **Table Editor**: Confirm `profiles`, `conversations`, `conversation_members`, `messages`, `message_reactions`, `conversation_preferences` exist with the **RLS enabled** badge.
   - **Storage**: Confirm `conversation-media` (Private) and `avatars` buckets exist.

---

## 6. Connect GitHub & Deploy to Vercel

1. Create a new **empty** repository named `tsika` on GitHub (do not initialize with a duplicate README if pushing an existing local repo).
2. In your `tsika` folder, push your code:
   ```bash
   git init
   git add .
   git commit -m "chore: initial tsika project"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/tsika.git
   git push -u origin main
   ```
3. Go to [vercel.com/new](https://vercel.com/new), click **Import** next to your `tsika` GitHub repo.
4. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` -> your production Vercel URL (e.g. `https://tsika.vercel.app`)
5. Click **Deploy**.
6. Update Supabase **Authentication -> URL Configuration** and Google OAuth **Authorized JavaScript origins** with your live `https://tsika.vercel.app` URL.

### Updating the Deployed App Later
Every time you push changes to `main` on GitHub (`git push`), Vercel automatically builds and deploys the updated version! If a phase adds a new SQL migration, run `npx supabase db push` before (or right as) you push code.
