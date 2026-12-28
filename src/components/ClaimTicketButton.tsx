"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, Ticket } from "lucide-react";
import {
  claimFreeTicketsAction,
  type ClaimTicketActionState,
} from "@/lib/actions";

interface ClaimTicketButtonProps {
  eventId: string;
  ticketTypeId: string;
  ticketTypeName: string;
  maxClaimable: number;
  isAuthenticated: boolean;
}

const initialState: ClaimTicketActionState = {};

export function ClaimTicketButton({
  eventId,
  ticketTypeId,
  ticketTypeName,
  maxClaimable,
  isAuthenticated,
}: ClaimTicketButtonProps) {
  const [state, formAction, isPending] = useActionState(
    claimFreeTicketsAction,
    initialState
  );
  const [quantity, setQuantity] = useState(1);

  if (!isAuthenticated) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(`/events/${eventId}`)}`}
        className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
      >
        <Ticket className="h-4 w-4" />
        Log in to claim free ticket
      </Link>
    );
  }

  const options = Array.from({ length: maxClaimable }, (_, idx) => idx + 1);
  const clampedQuantity = Math.min(Math.max(quantity, 1), maxClaimable);

  return (
    <form action={formAction} className="mt-3 space-y-2.5">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="ticketTypeId" value={ticketTypeId} />

      {state.error && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
          <span>{state.error}</span>
        </div>
      )}

      <div className="flex items-center gap-2">
        <label
          htmlFor={`claim-qty-${ticketTypeId}`}
          className="sr-only"
        >
          Quantity for {ticketTypeName}
        </label>
        <select
          id={`claim-qty-${ticketTypeId}`}
          name="quantity"
          value={clampedQuantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          disabled={isPending || maxClaimable <= 0}
          className="h-11 w-20 shrink-0 rounded-xl border border-slate-300 bg-white px-2.5 text-base font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:opacity-50"
        >
          {options.map((count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
        </select>

        <button
          type="submit"
          disabled={isPending || maxClaimable <= 0}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Claiming...
            </>
          ) : (
            <>
              <Ticket className="h-4 w-4" />
              {clampedQuantity === 1
                ? "Claim Free Ticket"
                : `Claim ${clampedQuantity} Free Tickets`}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
