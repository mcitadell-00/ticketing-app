import Link from "next/link";
import { Calendar, MapPin, Ticket, Users } from "lucide-react";
import {
  formatCapacity,
  formatEventDateTime,
  formatStartingPrice,
  isPastEvent,
} from "@/lib/format";
import type { EventSummary } from "@/lib/types";

interface EventCardProps {
  event: EventSummary;
  nowMs: number;
}

export function EventCard({ event, nowMs }: EventCardProps) {
  const cancelled = Boolean(event.cancelled_at);
  const past = isPastEvent(event.event_date, nowMs);
  const soldOut = !cancelled && !past && event.event_remaining <= 0;
  const tierCount = event.ticket_types.length;
  const startingPrice = formatStartingPrice(event.ticket_types);
  const allPaid =
    tierCount > 0 && event.ticket_types.every((tier) => tier.price_pesewas > 0);

  return (
    <Link
      href={`/events/${event.id}`}
      className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-2 text-lg font-semibold leading-snug text-slate-900 group-hover:text-teal-800">
            {event.name}
          </h2>
          {cancelled ? (
            <span className="shrink-0 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
              Cancelled
            </span>
          ) : past ? (
            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              Past
            </span>
          ) : soldOut ? (
            <span className="shrink-0 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
              Sold out
            </span>
          ) : null}
        </div>

        <dl className="space-y-2 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <dd>{formatEventDateTime(event.event_date)}</dd>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <dd className="line-clamp-1">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-teal-700" />
            <dd>
              {formatCapacity(event.event_remaining)} of{" "}
              {formatCapacity(event.capacity)} left
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <div className="min-w-0">
          <span className="block text-base font-bold text-slate-900">
            {startingPrice}
          </span>
          {allPaid && (
            <span className="block text-xs font-medium text-slate-500">
              Payments coming soon
            </span>
          )}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800">
          <Ticket className="h-3.5 w-3.5" />
          {tierCount} {tierCount === 1 ? "tier" : "tiers"}
        </span>
      </div>
    </Link>
  );
}
