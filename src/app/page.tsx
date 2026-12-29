import { Suspense } from "react";
import Link from "next/link";
import { AlertCircle, CalendarPlus, CheckCircle2, Plus, Ticket } from "lucide-react";
import { EventCard } from "@/components/EventCard";
import { EventFilters } from "@/components/EventFilters";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { listEvents } from "@/lib/events";

interface HomePageProps {
  searchParams: Promise<{
    q?: string | string[];
    show?: string | string[];
    deleted?: string | string[];
  }>;
}

function getParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

async function EventsContent({
  searchParams,
}: {
  searchParams: HomePageProps["searchParams"];
}) {
  const params = await searchParams;
  const query = getParam(params.q).trim();
  const showParam = getParam(params.show);
  const justDeleted = getParam(params.deleted) === "1";
  const upcomingOnly = showParam !== "all";

  const { events, error, configured, nowMs } = await listEvents({
    query,
    upcomingOnly,
  });

  return (
    <div className="space-y-6">
      {justDeleted && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3.5 text-sm text-teal-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
          <span>Your event has been permanently deleted.</span>
        </div>
      )}

      <EventFilters
        key={`${query}:${upcomingOnly}`}
        initialQuery={query}
        initialUpcomingOnly={upcomingOnly}
      />

      {!configured && <SupabaseSetupNotice />}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold">Could not load events</p>
            <p className="mt-0.5 text-red-700">{error}</p>
          </div>
        </div>
      )}

      {configured && !error && events.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <Ticket className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            {query
              ? "No events match your search"
              : upcomingOnly
                ? "No upcoming events yet"
                : "No events published yet"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            {query
              ? "Try a different event name or venue, or switch to showing all dates."
              : "Be the first to publish an event with ticket types and prices in GH₵."}
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {query && (
              <Link
                href="/"
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
              >
                Clear search
              </Link>
            )}
            <Link
              href="/events/new"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 sm:w-auto"
            >
              <CalendarPlus className="h-4 w-4" />
              Create an Event
            </Link>
          </div>
        </div>
      )}

      {events.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            Showing{" "}
            <span className="font-semibold text-slate-900">{events.length}</span>{" "}
            {events.length === 1 ? "event" : "events"}
            {upcomingOnly ? " upcoming" : " across all dates"}
            {query ? (
              <>
                {" "}
                for <span className="font-semibold text-slate-900">&ldquo;{query}&rdquo;</span>
              </>
            ) : null}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} nowMs={nowMs} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function EventsSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-[68px] animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}

export default function HomePage({ searchParams }: HomePageProps) {
  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="flex flex-col gap-4 rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-700 px-5 py-7 text-white shadow-sm sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:py-9">
        <div className="max-w-xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">
            Discover &amp; host public events
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Find your next event or list your own in minutes
          </h1>
          <p className="text-sm leading-relaxed text-teal-50/90 sm:text-base">
            Browse upcoming concerts, workshops, and gatherings with transparent ticket pricing in Ghana cedis (GH₵).
          </p>
        </div>

        <Link
          href="/events/new"
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-teal-800 shadow-xs transition hover:bg-teal-50"
        >
          <Plus className="h-4 w-4" />
          Create an Event
        </Link>
      </section>

      <Suspense fallback={<EventsSkeleton />}>
        <EventsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
