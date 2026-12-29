import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  Ban,
  Calendar,
  CheckCircle2,
  MapPin,
  Ticket,
} from "lucide-react";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { TicketQrCode } from "@/components/TicketQrCode";
import { formatEventDateTime, isPastEvent } from "@/lib/format";
import { listMyTickets } from "@/lib/tickets";

interface TicketsPageProps {
  searchParams: Promise<{ claimed?: string | string[] }>;
}

function getParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

async function TicketsContent({ searchParams }: TicketsPageProps) {
  const params = await searchParams;
  const claimedRaw = getParam(params.claimed);
  const claimedCount = /^\d+$/.test(claimedRaw) ? Number(claimedRaw) : 0;

  const { tickets, authenticated, error, configured, nowMs } =
    await listMyTickets();

  if (!configured) {
    return <SupabaseSetupNotice />;
  }

  if (!authenticated) {
    redirect("/login?next=/tickets");
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
      >
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <p className="font-semibold">Could not load your tickets</p>
          <p className="mt-1 text-red-700">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {claimedCount > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3.5 text-sm text-teal-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
          <span>
            Claimed {claimedCount}{" "}
            {claimedCount === 1 ? "free ticket" : "free tickets"}! Your unique QR{" "}
            {claimedCount === 1 ? "code is" : "codes are"} ready below.
          </span>
        </div>
      )}

      {tickets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <Ticket className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            No tickets claimed yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Browse upcoming events and claim free tickets to get your unique QR code here.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tickets.map((ticket) => {
            const eventName = ticket.event?.name ?? "Event";
            const eventDate = ticket.event?.event_date;
            const venue = ticket.event?.venue ?? "Venue TBA";
            const cancelled = Boolean(ticket.event?.cancelled_at);
            const tierName = ticket.ticket_type?.name ?? "Free Ticket";
            const past = eventDate ? isPastEvent(eventDate, nowMs) : false;

            return (
              <article
                key={ticket.id}
                className={`flex flex-col justify-between gap-5 rounded-3xl border bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:p-6 ${
                  cancelled ? "border-red-200 bg-red-50/20" : "border-slate-200"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {cancelled ? (
                      <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                        CANCELLED
                      </span>
                    ) : (
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                        FREE
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {tierName}
                    </span>
                    {!cancelled && past && (
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        Past
                      </span>
                    )}
                  </div>

                  <div>
                    <Link
                      href={`/events/${ticket.event_id}`}
                      className="text-lg font-bold leading-snug text-slate-900 transition hover:text-teal-700"
                    >
                      {eventName}
                    </Link>
                  </div>

                  {cancelled && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                      <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                      <span>
                        Event cancelled — this ticket is no longer valid for entry.
                      </span>
                    </div>
                  )}

                  <dl className="space-y-1.5 text-sm text-slate-600">
                    {eventDate && (
                      <div className="flex items-start gap-2">
                        <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                        <dd>{formatEventDateTime(eventDate)}</dd>
                      </div>
                    )}
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                      <dd>{venue}</dd>
                    </div>
                  </dl>

                  <p className="text-xs text-slate-400">
                    Claimed {formatEventDateTime(ticket.claimed_at)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-center border-t border-dashed border-slate-200 pt-5 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
                  <TicketQrCode
                    qrToken={ticket.qr_token}
                    label={`${eventName} — ${tierName}`}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function TicketsPage({ searchParams }: TicketsPageProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          My Tickets
        </h1>
        <p className="text-sm text-slate-600">
          Each claimed ticket has its own unique QR code. Only you can view your tickets.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="h-56 animate-pulse rounded-3xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        }
      >
        <TicketsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
