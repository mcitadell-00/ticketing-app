"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, Plus, Trash2 } from "lucide-react";
import { createEventAction, type CreateEventActionState } from "@/lib/actions";

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

interface TicketDraft {
  id: number;
  name: string;
  price: string;
  quantityLimit: string;
}

const initialState: CreateEventActionState = {};
const MAX_TICKET_TYPES = 20;

export function CreateEventForm() {
  const [state, formAction, isPending] = useActionState(
    createEventAction,
    initialState
  );
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [localDateTime, setLocalDateTime] = useState("");
  const [venue, setVenue] = useState("");
  const [capacity, setCapacity] = useState("");
  const [nextRowId, setNextRowId] = useState(2);
  const [tickets, setTickets] = useState<TicketDraft[]>([
    { id: 1, name: "General Admission", price: "", quantityLimit: "" },
  ]);

  const eventDateIso = (() => {
    if (!localDateTime) return "";
    const parsed = new Date(localDateTime);
    return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
  })();

  const ticketTypesJson = JSON.stringify(
    tickets.map(({ name: tierName, price, quantityLimit }) => ({
      name: tierName,
      price,
      quantityLimit,
    }))
  );

  function addTicketRow() {
    if (tickets.length >= MAX_TICKET_TYPES) return;
    setTickets((prev) => [
      ...prev,
      { id: nextRowId, name: "", price: "", quantityLimit: "" },
    ]);
    setNextRowId((prev) => prev + 1);
  }

  function removeTicketRow(id: number) {
    if (tickets.length <= 1) return;
    setTickets((prev) => prev.filter((row) => row.id !== id));
  }

  function updateTicketRow(
    id: number,
    field: "name" | "price" | "quantityLimit",
    value: string
  ) {
    setTickets((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  }

  const fieldErrors = state.fieldErrors ?? {};

  return (
    <form
      action={formAction}
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8"
      noValidate
    >
      <input type="hidden" name="eventDateIso" value={eventDateIso} />
      <input type="hidden" name="ticketTypesJson" value={ticketTypesJson} />

      {state.error && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{state.error}</span>
        </div>
      )}

      <div className="space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor="event-name"
            className="block text-sm font-medium text-slate-800"
          >
            Event name <span className="text-red-600">*</span>
          </label>
          <input
            id="event-name"
            name="name"
            type="text"
            maxLength={120}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Accra Jazz Night"
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          {fieldErrors.name && (
            <p className="text-xs font-medium text-red-600">{fieldErrors.name}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="event-description"
            className="block text-sm font-medium text-slate-800"
          >
            Description{" "}
            <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea
            id="event-description"
            name="description"
            rows={4}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Share what guests can expect, lineup details, or dress code..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{fieldErrors.description ?? "Max 2,000 characters"}</span>
            <span>{description.length}/2000</span>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="event-date"
              className="block text-sm font-medium text-slate-800"
            >
              Date &amp; time <span className="text-red-600">*</span>
            </label>
            <input
              id="event-date"
              type="datetime-local"
              ref={(el) => {
                if (el) {
                  el.min = toLocalDateTimeInputValue(new Date());
                }
              }}
              onFocus={(e) => {
                e.currentTarget.min = toLocalDateTimeInputValue(new Date());
              }}
              required
              value={localDateTime}
              onChange={(e) => setLocalDateTime(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            {fieldErrors.eventDateIso && (
              <p className="text-xs font-medium text-red-600">
                {fieldErrors.eventDateIso}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="event-capacity"
              className="block text-sm font-medium text-slate-800"
            >
              Total capacity <span className="text-red-600">*</span>
            </label>
            <input
              id="event-capacity"
              name="capacity"
              type="number"
              min={1}
              max={1000000}
              step={1}
              inputMode="numeric"
              required
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              placeholder="e.g. 250"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            {fieldErrors.capacity && (
              <p className="text-xs font-medium text-red-600">
                {fieldErrors.capacity}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="event-venue"
            className="block text-sm font-medium text-slate-800"
          >
            Venue <span className="text-red-600">*</span>
          </label>
          <input
            id="event-venue"
            name="venue"
            type="text"
            maxLength={200}
            required
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="e.g. National Theatre, Accra"
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          {fieldErrors.venue && (
            <p className="text-xs font-medium text-red-600">{fieldErrors.venue}</p>
          )}
        </div>
      </div>

      <fieldset className="space-y-3 border-t border-slate-200 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <legend className="text-sm font-semibold text-slate-900">
              Ticket types &amp; prices (GH₵){" "}
              <span className="text-red-600">*</span>
            </legend>
            <p className="text-xs text-slate-500">
              Enter <span className="font-medium">0</span> for a Free ticket tier. Each tier&apos;s quantity limit cannot exceed total event capacity.
            </p>
          </div>
          <button
            type="button"
            onClick={addTicketRow}
            disabled={tickets.length >= MAX_TICKET_TYPES}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 text-sm font-semibold text-teal-800 transition hover:bg-teal-100 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add ticket type
          </button>
        </div>

        <div className="space-y-3">
          {tickets.map((ticket, index) => {
            const nameError = fieldErrors[`ticketTypes.${index}.name`];
            const priceError = fieldErrors[`ticketTypes.${index}.price`];
            const limitError = fieldErrors[`ticketTypes.${index}.quantityLimit`];

            return (
              <div
                key={ticket.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="grid gap-3 sm:grid-cols-[1fr_9.5rem_7.5rem_auto] sm:items-end">
                  <div className="space-y-1">
                    <label
                      htmlFor={`ticket-name-${ticket.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Ticket name
                    </label>
                    <input
                      id={`ticket-name-${ticket.id}`}
                      type="text"
                      maxLength={80}
                      required
                      value={ticket.name}
                      onChange={(e) =>
                        updateTicketRow(ticket.id, "name", e.target.value)
                      }
                      placeholder="e.g. Early Bird, Regular, VIP"
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`ticket-price-${ticket.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Price (GH₵)
                    </label>
                    <div className="relative">
                      <span
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500"
                        aria-hidden="true"
                      >
                        GH₵
                      </span>
                      <input
                        id={`ticket-price-${ticket.id}`}
                        type="text"
                        inputMode="decimal"
                        required
                        value={ticket.price}
                        onChange={(e) =>
                          updateTicketRow(ticket.id, "price", e.target.value)
                        }
                        placeholder="0.00"
                        className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-12 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`ticket-limit-${ticket.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Qty limit
                    </label>
                    <input
                      id={`ticket-limit-${ticket.id}`}
                      type="number"
                      min={1}
                      max={capacity ? Number(capacity) : 1000000}
                      step={1}
                      inputMode="numeric"
                      required
                      value={ticket.quantityLimit}
                      onChange={(e) =>
                        updateTicketRow(
                          ticket.id,
                          "quantityLimit",
                          e.target.value
                        )
                      }
                      placeholder={capacity || "e.g. 50"}
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeTicketRow(ticket.id)}
                    disabled={tickets.length <= 1}
                    aria-label={`Remove ticket type ${index + 1}`}
                    title={
                      tickets.length <= 1
                        ? "At least one ticket type is required"
                        : "Remove ticket type"
                    }
                    className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40 sm:w-11 sm:px-0"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="sm:hidden">Remove tier</span>
                  </button>
                </div>

                {(nameError || priceError || limitError) && (
                  <p className="mt-2 text-xs font-medium text-red-600">
                    {nameError ?? priceError ?? limitError}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {fieldErrors.ticketTypes && (
          <p className="text-xs font-medium text-red-600">
            {fieldErrors.ticketTypes}
          </p>
        )}
      </fieldset>

      <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-end">
        <Link
          href="/"
          className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 text-sm font-semibold text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPending ? "Publishing event..." : "Publish Event"}
        </button>
      </div>
    </form>
  );
}
