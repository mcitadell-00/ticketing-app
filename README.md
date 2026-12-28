# AkwaabaPass — Event Ticketing Web App (Stages 1–3)

A mobile-friendly public event ticketing web app built with **Next.js (App Router, TypeScript, Tailwind CSS)** and **Supabase (Postgres + Auth)**. All prices are listed in **Ghana cedis (GHS / GH₵)** and stored as integer **pesewas** (`100` pesewas = `GH₵1.00`).

## Features
### Stage 1
- **Sign up, log in, and log out** with Supabase Auth (email & password)
- **Create an event** (authenticated): name, optional description, future date & time, venue, capacity, and 1–20 dynamic ticket types with prices in `GH₵` (`0` = `Free`) and quantity limits
- **Browse events** (public): search by event name or venue, toggle upcoming vs. all dates, and view event details

### Stage 2 (Free Tickets Only — No Payments Yet)
- **Per-tier quantity limits** (`1..event.capacity`), while combined sales remain capped by `event.capacity`
- **Free ticket claiming** for logged-in users with a **4-ticket-per-user-per-event limit** across all tiers and repeat claims
- **Database-enforced invariants** under `events` → `ticket_types` `FOR UPDATE` row locks (free tiers only, future events only, per-user cap, tier limit, and event capacity)
- **Unique QR codes** shown under **`/tickets` ("My Tickets")**, strictly private via RLS

### Stage 3 (Gate QR Scanner & Live Dashboard — No Payments Yet)
- **Creator-only gate check-in** at `/events/[id]/checkin` (enforced in UI and all database RPCs)
- **Phone camera QR scanning** (`html5-qrcode`, rear camera, scan cooldown) + always-visible **manual code entry** (`AP-XXXXXXXX` or full `ap_...` token)
- **One-time check-in enforced in Postgres** (conditional `UPDATE ... WHERE checked_in_at IS NULL` + `prevent_ticket_re_checkin` trigger, allowing `checked_in_by` → `NULL` on account deletion while keeping `checked_in_at` locked)
- **Live dashboard** (auto-refreshes every 5s + manual Refresh): tickets claimed, checked in, not yet arrived, separate **walk-ins** counter with **+1** and **Undo (-1)**, tier breakdown, and recent check-ins

## Setup Steps

### 1. Run Supabase Migrations (In Order)
In **Supabase Dashboard → SQL Editor → New query**, run:
1. `supabase/migrations/0001_stage1_init.sql` (Stage 1)
2. `supabase/migrations/0002_stage2_free_tickets.sql` (Stage 2 — non-destructive)
3. `supabase/migrations/0003_stage3_checkin.sql` (Stage 3 — non-destructive)

### 2. Configure Auth Redirect URLs
1. Open **Authentication → URL Configuration**.
2. Set **Site URL** to `http://localhost:3000`.
3. Under **Redirect URLs**, add `http://localhost:3000/auth/callback`.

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

## Testing the Camera on Your Phone
Mobile browsers require **HTTPS** (or `localhost`) to access the camera. `next.config.ts` already allows `*.trycloudflare.com` in `allowedDevOrigins`.

### Option 1 (Recommended — iPhone & Android): Cloudflare Tunnel
1. Keep `npm run dev` running in terminal 1.
2. In terminal 2, run:
   ```bash
   npx cloudflared tunnel --url http://localhost:3000
   ```
3. Open the printed `https://....trycloudflare.com` URL on your phone, log in as the **event creator**, open your event → **Gate Check-in**, and tap **Start Camera**.
4. Point the camera at a claimed ticket QR code displayed on your laptop (or a second phone on `/tickets`).

### Option 2 (Android only): Chrome USB Port Forwarding
Connect via USB with USB debugging enabled, open `chrome://inspect/#devices` → **Port forwarding** (`3000` → `localhost:3000`), and open `http://localhost:3000` in Chrome on your phone.

## Stage 3 Manual Test Checklist
1. **Run Migration 0003:** Confirm existing events, tiers, and tickets remain intact (`walk_in_count = 0`, `checked_in_at = NULL`).
2. **Creator-only access:** Logged-out visitors redirect to `/login`. Non-creators see no **Gate Check-in** button, get **Access denied** at `/events/[id]/checkin`, and get `42501` if calling the RPCs directly.
3. **First check-in (camera & manual):** Scan a QR code or type `AP-XXXXXXXX` → green banner, **Checked in** +1, **Not yet arrived** -1, appears in **Recent check-ins**.
4. **Duplicate check-in blocked:** Scan or enter the same ticket again → amber banner showing the exact first check-in timestamp; counts unchanged. Direct SQL `UPDATE tickets SET checked_in_at = NULL` fails via trigger.
5. **Wrong event & invalid codes:** Scanning a ticket from a different event shows a red banner (`This ticket belongs to a different event.`); bogus codes show `Ticket not found for this event.`.
6. **Walk-ins (+1 & Undo):** Tap **+1 Walk-in** twice → **Walk-ins** shows `2` and **Total inside** rises by `2`, while claimed/checked-in/waiting ticket counts stay unchanged. Tap **Undo (-1)** → drops to `1` and disables at `0`.
7. **Live polling:** Open `/events/[id]/checkin` on phone and laptop — actions on one update the other within ~5 seconds.
