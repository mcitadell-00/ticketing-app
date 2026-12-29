# AkwaabaPass — Event Ticketing Web App

A mobile-friendly public event ticketing web app built with **Next.js (App Router, TypeScript, Tailwind CSS)** and **Supabase (Postgres + Auth)**. All prices are listed in **Ghana cedis (GHS / GH₵)** and stored as integer **pesewas** (`100` pesewas = `GH₵1.00`).

Currently supports **free tickets only**. Paid ticket types are clearly labeled **"Payments coming soon"**.

## Features
- **Accounts & auth:** Sign up, log in, log out, and **password reset** (`/forgot-password` → `/reset-password`) via Supabase Auth
- **Create events:** Name, optional description, future date & time, venue, capacity, and 1–20 ticket types with `GH₵` prices and per-tier quantity limits
- **Public browsing:** Search by event name or venue, filter upcoming vs. all dates, and view live remaining counts
- **Free ticket claiming:** Logged-in users can claim free tickets (up to 4 per user per event across all tiers and repeat claims), strictly enforced in Postgres under serialized row locks
- **Unique QR codes:** View claimed tickets under **`/tickets` ("My Tickets")** — readable only by the ticket owner via Row Level Security
- **Creator gate check-in:** Phone camera QR scanning (`html5-qrcode`) + manual code entry (`AP-XXXXXXXX` or full token) at `/events/[id]/checkin`, one-time check-in enforced in Postgres, live attendance dashboard (claimed, checked in, not yet arrived, separate walk-ins `+1` / Undo)
- **Privacy & polish:** `/privacy` policy page, friendly error/404/loading states

## Local Setup

### 1. Run Supabase Migrations (In Order)
In **Supabase Dashboard → SQL Editor → New query**, run:
1. `supabase/migrations/0001_stage1_init.sql`
2. `supabase/migrations/0002_stage2_free_tickets.sql`
3. `supabase/migrations/0003_stage3_checkin.sql`
4. `supabase/migrations/0004_launch_polish.sql`
5. `supabase/migrations/0005_event_cancel_delete.sql`

*(All migrations are safe to run in order and preserve existing data. Note: deleting a creator's auth account is blocked while any of their events have claimed tickets, so guests never lose their tickets.)*

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 3. Configure Supabase Auth URLs (Local)
In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `http://localhost:3000`
- **Redirect URLs:**
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/auth/callback?next=/reset-password`

### 4. Run Locally
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Deploy to Vercel (Private GitHub Repository)

1. **Run migration 0004** (`supabase/migrations/0004_launch_polish.sql`) in **Supabase Dashboard → SQL Editor**.
2. **Create a Private GitHub repository** (empty — do not initialize with a README or `.gitignore`).
3. **Push your local repo:**
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_PRIVATE_REPO.git
   git branch -M main
   git push -u origin main
   ```
   Confirm `.env.local` does **not** appear in the repository on GitHub (only `.env.example`).
4. **Import into Vercel:**
   - Go to https://vercel.com/new → **Import Git Repository**.
   - Grant GitHub access to your private repository and select it.
   - Confirm Framework Preset is **Next.js** (default build command `npm run build`).
5. **Add Environment Variables in Vercel** (`Production` and `Preview`):
   - `NEXT_PUBLIC_SUPABASE_URL` — your Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — your Supabase Publishable or legacy Anon key
   - `NEXT_PUBLIC_SITE_URL` — `https://YOUR_PROJECT.vercel.app` (no trailing slash; **required** for password reset and sign-up email links)
   - *(Never add a `service_role` or secret key to Vercel client env vars.)*
6. **Deploy** and note your assigned `https://YOUR_PROJECT.vercel.app` URL. If it differs from what you entered for `NEXT_PUBLIC_SITE_URL`, update `NEXT_PUBLIC_SITE_URL` in Vercel and redeploy.
7. **Update Supabase Auth URL Configuration:**
   - **Site URL:** `https://YOUR_PROJECT.vercel.app`
   - **Redirect URLs** (add every exact URL below):
     - `https://YOUR_PROJECT.vercel.app/auth/callback`
     - `https://YOUR_PROJECT.vercel.app/auth/callback?next=/reset-password`
     - `http://localhost:3000/auth/callback` *(keep for local dev)*
     - `http://localhost:3000/auth/callback?next=/reset-password` *(keep for local dev)*
8. **Configure Custom SMTP (Required Before Inviting Anyone):**
   - In **Supabase Dashboard → Project Settings → Authentication → SMTP Settings**, connect a custom SMTP provider (e.g., Resend, Postmark, Brevo, or Amazon SES) with a verified sender domain.
   - Supabase's built-in email sender is strictly rate-limited and **must** be replaced before inviting users, otherwise sign-up confirmation and password reset emails will fail or be dropped.
9. **Live Smoke Test on Your Phone:**
   - Open `https://YOUR_PROJECT.vercel.app` on your phone (HTTPS enables the rear camera natively — no tunnel needed).
   - Test sign-up, password reset email delivery, browsing, `/privacy`, claiming a free ticket, and gate QR check-in.

## Automated Checks
```bash
npx tsc --noEmit
npm run lint
npm run build
```
