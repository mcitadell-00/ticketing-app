# AkwaabaPass — Event Ticketing Web App (Stages 1 & 2)

A mobile-friendly public event ticketing web app built with **Next.js (App Router, TypeScript, Tailwind CSS)** and **Supabase (Postgres + Auth)**. All prices are listed in **Ghana cedis (GHS / GH₵)** and stored as integer **pesewas** (`100` pesewas = `GH₵1.00`).

## Features
### Stage 1
- **Sign up, log in, and log out** with Supabase Auth (email & password)
- **Create an event** (authenticated): name, optional description, date & time (must be in the future), venue, capacity, and 1–20 dynamic ticket types with prices in `GH₵` (`0` = `Free`) and quantity limits
- **Browse events** (public): search by event name or venue, toggle upcoming vs. all dates, and view full event details with ticket tiers and prices

### Stage 2 (Free Tickets Only — No Payments Yet)
- **Per-tier quantity limits** (`1..event.capacity`), while combined sales across all tiers remain capped by the event's `capacity`
- **Free ticket claiming** for logged-in users with a **4-ticket-per-user-per-event limit** across all tiers and repeat claims
- **Database-enforced invariants** (inside serialized `events` → `ticket_types` `FOR UPDATE` row locks in both trigger and RPC): free tiers only, future events only, per-user cap, per-tier limit, and event capacity
- **Unique QR codes** shown under **`/tickets` ("My Tickets")**, strictly private to the ticket owner via RLS

## Setup Steps

### 1. Run Supabase Migrations
1. Go to https://supabase.com/dashboard and open your project.
2. In **SQL Editor → New query**, run in order:
   - `supabase/migrations/0001_stage1_init.sql` (Stage 1 tables, RLS, RPC)
   - `supabase/migrations/0002_stage2_free_tickets.sql` (Stage 2 non-destructive migration: adds `quantity_limit` with backfill, creates `tickets`, strict RLS, oversell/cap triggers & RPCs)
3. Confirm `public.events`, `public.ticket_types`, and `public.tickets` appear in **Table Editor** with RLS enabled.

### 2. Configure Auth Redirect URLs
1. Open **Authentication → URL Configuration**.
2. Set **Site URL** to `http://localhost:3000`.
3. Under **Redirect URLs**, add `http://localhost:3000/auth/callback`.
4. *(Optional for faster local testing)* In **Authentication → Sign In / Providers → Email**, disable **Confirm email** to log in immediately after sign-up.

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

## Stage 2 Manual Test Checklist
1. **Run Migration 0002:** Confirm existing Stage 1 events & tiers remain intact and every existing tier now has `quantity_limit = event.capacity`.
2. **Create Event with Tier Limits:** Create an event with `capacity = 5`, `Early Bird` (`GH₵0`, limit `3`), `General Free` (`GH₵0`, limit `5`), and `VIP` (`GH₵50`, limit `2`). Verify a limit `> 5` is rejected.
3. **Claim Free Tickets & QR Codes:** Log in as User A, claim `2` `Early Bird` tickets → verify redirect to `/tickets?claimed=2` showing **2 distinct QR codes** and `1` Early Bird remaining (`3` event spots remaining, `2 of 4` user tickets used).
4. **Per-User Limit (4 total across tiers & repeat claims):** Claim `2` `General Free` tickets → now `4 of 4`. Confirm User A cannot claim any more tickets for that event from either tier.
5. **Tier Limit & Event Capacity:** As User B, claim the last `1` `Early Bird` → confirm tier and event show **Sold out** when total issued hits `5`.
6. **Paid Tier & Past Event Blocked:** Confirm `VIP` shows **Payments coming soon** and direct RPC calls for paid tiers or past events are rejected by Postgres.
7. **Privacy / RLS:** Confirm User B cannot see User A's tickets on `/tickets`, logged-out reads of `/rest/v1/tickets` are blocked/empty, and direct `POST /rest/v1/tickets` is rejected.
8. **Concurrent Oversell & Per-User Cap:** Fire two parallel claims for the last spot (or the user's 4th ticket) and confirm exactly one succeeds.
9. **Mobile Check (`375 × 812`):** Confirm QR codes render cleanly with white quiet zones and scan with a phone camera.
