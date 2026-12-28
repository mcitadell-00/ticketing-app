# AkwaabaPass — Event Ticketing Web App (Stage 1)

A mobile-friendly public event ticketing web app built with **Next.js (App Router, TypeScript, Tailwind CSS)** and **Supabase (Postgres + Auth)**. All prices are listed in **Ghana cedis (GHS / GH₵)** and stored as integer **pesewas** (`100` pesewas = `GH₵1.00`).

## Stage 1 Features
- **Sign up, log in, and log out** with Supabase Auth (email & password)
- **Create an event** (authenticated): name, optional description, date & time, venue, capacity, and 1–20 dynamic ticket types with prices in `GH₵` (`0` = `Free`)
- **Browse events** (public): search by event name or venue, toggle upcoming vs. all dates, and view full event details with ticket tiers and prices

## Setup Steps

### 1. Create a Supabase Project
1. Go to https://supabase.com/dashboard and create a new project.
2. Open **SQL Editor → New query**, paste the contents of `supabase/migrations/0001_stage1_init.sql`, and click **Run**.
3. Confirm `public.events` and `public.ticket_types` appear in **Table Editor** with RLS enabled.

### 2. Configure Auth Redirect URLs
1. Open **Authentication → URL Configuration**.
2. Set **Site URL** to `http://localhost:3000`.
3. Under **Redirect URLs**, add `http://localhost:3000/auth/callback`.
4. *(Optional for faster local testing)* In **Authentication → Sign In / Providers → Email**, disable **Confirm email** to log in immediately after sign-up. Leave it enabled to test the email confirmation link flow.

### 3. Configure `.env.local`
Copy `.env.example` to `.env.local` and fill in your credentials from **Project Settings → API (or API Keys)**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

### 4. Run Locally
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Automated Checks
```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Manual Test Checklist (Stage 1)
1. **Public browse (logged out):** Open `/` and confirm it renders without requiring login.
2. **Auth gate:** Visit `/events/new` while logged out and confirm redirect to `/login?next=/events/new`.
3. **Sign up:** Go to `/signup`, verify invalid email / short password errors, then create an account. Confirm immediate login (if email confirmation is off) or the confirmation email notice (if on).
4. **Log out & log in:** Log out from the header, then visit `/login?next=/events/new`, sign in, and verify redirect back to `/events/new`.
5. **Create Event validation:** Try submitting with blank fields, capacity `0`, negative price, or >2 decimal places (e.g. `12.345`). Verify inline errors and that no partial database rows are created. Verify the last remaining ticket row cannot be removed.
6. **Create Event happy path:** Create an event with an optional description and multiple ticket tiers (e.g. `Early Bird` `0`, `Regular` `50`, `VIP` `150.50`). Confirm redirect to `/events/[id]` and verify `Free`, `GH₵50.00`, and `GH₵150.50` render properly.
7. **Browse & filter:** Return to `/` and confirm the card displays starting price (`Free` or `From GH₵...`), tier count, date/time, venue, and capacity. Test search by name, search by venue, and toggling **Upcoming only** / **Showing all dates**.
8. **RLS security check:** Log out and confirm you can still browse `/` and `/events/[id]`, and verify unauthenticated `POST` requests to `/rest/v1/events` using your anon/publishable key are rejected (`401`/`403`).
9. **Mobile check:** In browser DevTools, switch to `375 × 812` and check `/`, `/events/[id]`, `/events/new`, `/login`, and `/signup` for clean spacing, no horizontal scrolling, readable `GH₵` prices, and easy tap targets.
