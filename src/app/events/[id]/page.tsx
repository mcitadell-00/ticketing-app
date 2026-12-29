import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  ScanLine,
  Ticket,
  Users,
} from "lucide-react";
import { ClaimTicketButton } from "@/components/ClaimTicketButton";
import { ManageEventActions } from "@/components/ManageEventActions";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { getEventById } from "@/lib/events";
import {
  formatCapacity,
  formatEventDate,
  formatEventTime,
  formatPriceFromPesewas,
  isPastEvent,
} from "@/lib/format";
import { getMyEventTicketStatus } from "@/lib/tickets";
import { MAX_TICKETS_PER_USER_PER_EVENT } from "@/lib/validation";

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

  const cancelled = Boolean(event.cancelled_at);
  const past = isPastEvent(event.event_date, nowMs);
  const eventSoldOut = event.event_remaining <= 0;
  const { isAuthenticated, userId, claimedCount } = await getMyEventTicketStatus(
    event.id
  );
  const isCreator = isAuthenticated && userId === event.created_by;
  const userRemainingAllowance = Math.max(
    MAX_TICKETS_PER_USER_PER_EVENT - claimedCount,
    0
  );
  const userLimitReached = isAuthenticated && userRemainingAllowance <= 0;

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

      {cancelled && event.cancelled_at && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900"
        >
          <Ban className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <span>
            This event was cancelled on {formatEventDate(event.cancelled_at)}. Ticket claims and check-in are closed.
          </span>
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        <div
          className={`px-5 py-7 text-white sm:px-8 sm:py-9 ${
            cancelled
              ? "bg-gradient-to-br from-slate-700 via-slate-600 to-slate-700"
              : "bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-700"
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                  {cancelled
                    ? "Cancelled"
                    : past
                      ? "Event ended"
                      : eventSoldOut
                        ? "Sold out"
                        : "Upcoming event"}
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

            {isCreator && (
              <Link
                href={`/events/${event.id}/checkin`}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-teal-800 shadow-xs transition hover:bg-teal-50"
              >
                <ScanLine className="h-4 w-4" />
                Gate Check-in
              </Link>
            )}
          </div>
        </div>

        <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1.15fr_1fr]">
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
                    Event capacity &amp; availability
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {formatCapacity(event.event_remaining)} of{" "}
                    {formatCapacity(event.capacity)} spots remaining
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
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Ticket className="h-5 w-5 text-teal-700" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Tickets
                  </h2>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  Max {MAX_TICKETS_PER_USER_PER_EVENT} per person
                </span>
              </div>

              {isAuthenticated && claimedCount > 0 && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-900">
                  <span className="font-medium">
                    {userLimitReached
                      ? `Limit reached (${claimedCount} of ${MAX_TICKETS_PER_USER_PER_EVENT} claimed)`
                      : `You have ${claimedCount} of ${MAX_TICKETS_PER_USER_PER_EVENT} tickets for this event`}
                  </span>
                  <Link
                    href="/tickets"
                    className="font-semibold text-teal-800 underline hover:text-teal-950"
                  >
                    View My Tickets
                  </Link>
                </div>
              )}

              <ul className="mt-4 space-y-3">
                {event.ticket_types.map((tier) => {
                  const isFree = tier.price_pesewas === 0;
                  const effectiveRemaining = Math.min(
                    tier.tier_remaining,
                    event.event_remaining
                  );
                  const tierSoldOut = tier.tier_remaining <= 0 || eventSoldOut;
                  const maxClaimable = Math.min(
                    isAuthenticated
                      ? userRemainingAllowance
                      : MAX_TICKETS_PER_USER_PER_EVENT,
                    effectiveRemaining
                  );

                  return (
                    <li
                      key={tier.id}
                      className="rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="text-sm font-semibold text-slate-900">
                            {tier.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {tierSoldOut
                              ? "0 remaining"
                              : `${formatCapacity(tier.tier_remaining)} of ${formatCapacity(tier.quantity_limit)} left`}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-base font-bold ${
                            isFree ? "text-teal-700" : "text-slate-900"
                          }`}
                        >
                          {formatPriceFromPesewas(tier.price_pesewas)}
                        </span>
                      </div>

                      {!isFree ? (
                        <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-center text-xs font-medium text-slate-600">
                          Payments coming soon
                        </p>
                      ) : cancelled ? (
                        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-center text-xs font-semibold text-red-700">
                          Event cancelled
                        </p>
                      ) : past ? (
                        <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-center text-xs font-medium text-slate-600">
                          Event ended
                        </p>
                      ) : tierSoldOut ? (
                        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-center text-xs font-semibold text-red-700">
                          {eventSoldOut ? "Event sold out" : "Sold out"}
                        </p>
                      ) : userLimitReached ? (
                        <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-center text-xs font-medium text-slate-600">
                          Max {MAX_TICKETS_PER_USER_PER_EVENT} tickets claimed
                        </p>
                      ) : (
                        <ClaimTicketButton
                          eventId={event.id}
                          ticketTypeId={tier.id}
                          ticketTypeName={tier.name}
                          maxClaimable={maxClaimable}
                          isAuthenticated={isAuthenticated}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-600">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>
                  Free tickets receive a unique QR code in My Tickets. Paid ticket types are labeled &ldquo;Payments coming soon&rdquo;.
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
      {isCreator && (
        <ManageEventActions
          eventId={event.id}
          eventName={event.name}
          claimedCount={event.event_claimed}
          isCancelled={cancelled}
        />
      )}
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
