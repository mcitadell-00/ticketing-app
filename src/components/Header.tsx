import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { LogOut, Plus, Ticket } from "lucide-react";
import { signOutAction } from "@/lib/actions";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

async function HeaderAuthControls() {
  await io();

  if (!isSupabaseConfigured()) {
    return (
      <div className="flex items-center gap-2">
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
        >
          Log in
        </Link>
        <Link
          href="/signup"
          className="inline-flex min-h-11 items-center rounded-xl bg-teal-700 px-3.5 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          Sign up
        </Link>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
        >
          Log in
        </Link>
        <Link
          href="/signup"
          className="inline-flex min-h-11 items-center rounded-xl bg-teal-700 px-3.5 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          Sign up
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Link
        href="/tickets"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 sm:px-3"
      >
        <Ticket className="h-4 w-4 shrink-0 sm:hidden" />
        <span className="hidden sm:inline">My Tickets</span>
        <span className="sm:hidden">Tickets</span>
      </Link>
      <Link
        href="/events/new"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-teal-700 px-3 text-sm font-semibold text-white transition hover:bg-teal-800 sm:px-3.5"
      >
        <Plus className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">Create Event</span>
        <span className="sm:hidden">Create</span>
      </Link>
      <form action={signOutAction}>
        <button
          type="submit"
          aria-label="Log out"
          title={`Log out (${user.email ?? "account"})`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 sm:px-3"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">Log out</span>
        </button>
      </form>
    </div>
  );
}

function HeaderAuthFallback() {
  return (
    <div className="flex items-center gap-2" aria-hidden="true">
      <div className="h-11 w-16 animate-pulse rounded-xl bg-slate-100" />
      <div className="h-11 w-20 animate-pulse rounded-xl bg-slate-100" />
    </div>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-base font-bold tracking-tight text-slate-900 transition hover:text-teal-700 sm:text-lg"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
            <Ticket className="h-5 w-5" />
          </span>
          <span>AkwaabaPass</span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/"
            className="hidden min-h-11 items-center rounded-xl px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 sm:inline-flex"
          >
            Browse Events
          </Link>
          <Suspense fallback={<HeaderAuthFallback />}>
            <HeaderAuthControls />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
