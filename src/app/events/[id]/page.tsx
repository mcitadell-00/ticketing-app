import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Ticket,
  Users,
} from "lucide-react";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { getEventById } from "@/lib/events";
import {
  formatCapacity,
  formatEventDate,
  formatEventTime,
  formatPriceFromPesewas,
  isPastEvent,
} from "@/lib/format";

interface EventDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string | string[] }>;
}

function getParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

async function EventDetailContent({
  params,
  searchParams,
}: EventDetailPageProps) {
  const { id } = await params;
  const query = await searchParams;
  const justCreated = getParam(query.created) === "1";

  const { event, error, configured, nowMs } = await getEventById(id);

  if (!configured) {
    return <SupabaseSetupNotice />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
      >
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <p className="font-semibold">Could not load this event</p>
          <p className="mt-1 text-red-700">{error}</p>
        </div>
      </div>
    );
  }

  if (!event) {
    notFound();
  }

  const past = isPastEvent(event.event_date, nowMs);

  return (
    <div className="space-y-6">
      {justCreated && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3.5 text-sm text-teal-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
          <span>
            Your event has been published and is now visible to the public.
          </span>
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        <div className="bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-700 px-5 py-7 text-white sm:px-8 sm:py-9">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
              {past ? "Past event" : "Upcoming event"}
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-teal-50">
              {event.ticket_types.length}{" "}
              {event.ticket_types.length === 1 ? "ticket tier" : "ticket tiers"}
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            {event.name}
          </h1>
        </div>

        <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1.25fr_1fr]">
          <div className="space-y-6">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4">
                <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Date
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {formatEventDate(event.event_date)}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Time
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {formatEventTime(event.event_date)}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 sm:col-span-2">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Venue
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {event.venue}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 sm:col-span-2">
                <Users className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Capacity
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {formatCapacity(event.capacity)} guests
                  </dd>
                </div>
              </div>
            </dl>

            {event.description && (
              <section className="space-y-2 border-t border-slate-100 pt-6">
                <h2 className="text-base font-semibold text-slate-900">
                  About this event
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {event.description}
                </p>
              </section>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <div className="flex items-center gap-2">
                <Ticket className="h-5 w-5 text-teal-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  Ticket types &amp; prices
                </h2>
              </div>

              <ul className="mt-4 divide-y divide-slate-200">
                {event.ticket_types.map((tier) => (
                  <li
                    key={tier.id}
                    className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                  >
                    <span className="text-sm font-medium text-slate-800">
                      {tier.name}
                    </span>
                    <span className="shrink-0 text-base font-bold text-slate-900">
                      {formatPriceFromPesewas(tier.price_pesewas)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-600">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>
                  Online ticket purchasing is coming in a future stage. Prices are listed in Ghana cedis (GH₵).
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function EventDetailPage({
  params,
  searchParams,
}: EventDetailPageProps) {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <Link
        href="/"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-teal-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to all events
      </Link>

      <Suspense
        fallback={
          <div className="h-[460px] animate-pulse rounded-3xl border border-slate-200 bg-white" />
        }
      >
        <EventDetailContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
