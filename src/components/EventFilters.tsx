"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

interface EventFiltersProps {
  initialQuery: string;
  initialUpcomingOnly: boolean;
}

export function EventFilters({
  initialQuery,
  initialUpcomingOnly,
}: EventFiltersProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [upcomingOnly, setUpcomingOnly] = useState(initialUpcomingOnly);
  const [isPending, startTransition] = useTransition();

  function navigateWithFilters(nextQuery: string, nextUpcomingOnly: boolean) {
    const params = new URLSearchParams();
    const trimmed = nextQuery.trim();
    if (trimmed) {
      params.set("q", trimmed);
    }
    if (!nextUpcomingOnly) {
      params.set("show", "all");
    }
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/?${qs}` : "/");
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigateWithFilters(query, upcomingOnly);
  }

  function handleToggleUpcoming() {
    const nextValue = !upcomingOnly;
    setUpcomingOnly(nextValue);
    navigateWithFilters(query, nextValue);
  }

  function handleClear() {
    setQuery("");
    navigateWithFilters("", upcomingOnly);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:flex-row sm:items-center"
      role="search"
      aria-label="Search events"
    >
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          name="q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by event name or venue..."
          aria-label="Search by event name or venue"
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
        />
        {query && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <button
          type="button"
          onClick={handleToggleUpcoming}
          aria-pressed={upcomingOnly}
          className={`inline-flex h-11 flex-1 items-center justify-center rounded-xl border px-3.5 text-sm font-medium whitespace-nowrap transition sm:flex-none ${
            upcomingOnly
              ? "border-teal-700 bg-teal-50 text-teal-800"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {upcomingOnly ? "Upcoming only" : "Showing all dates"}
        </button>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60 sm:flex-none"
        >
          {isPending ? "Searching..." : "Search"}
        </button>
      </div>
    </form>
  );
}
