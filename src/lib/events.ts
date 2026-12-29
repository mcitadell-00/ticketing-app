import { io } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type {
  EventRecord,
  EventSummary,
  TicketAvailabilityRow,
  TicketTypeRecord,
  TicketTypeWithAvailability,
} from "@/lib/types";

export interface ListEventsOptions {
  query?: string;
  upcomingOnly?: boolean;
}

export interface ListEventsResult {
  events: EventSummary[];
  error: string | null;
  configured: boolean;
  nowMs: number;
}

function sanitizePostgrestSearch(input: string): string {
  // Strip PostgREST filter syntax characters so .or() remains safe.
  return input.replace(/[,()%*\\]/g, " ").trim();
}

export async function listEvents(
  options: ListEventsOptions = {}
): Promise<ListEventsResult> {
  await io();
  const nowMs = Date.now();

  if (!isSupabaseConfigured()) {
    return { events: [], error: null, configured: false, nowMs };
  }

  const supabase = await createClient();
  let queryBuilder = supabase
    .from("events")
    .select(
      "id, name, description, event_date, venue, capacity, cancelled_at, ticket_types ( id, name, price_pesewas, quantity_limit, sort_order )"
    )
    .order("event_date", { ascending: true })
    .order("sort_order", { referencedTable: "ticket_types", ascending: true });

  if (options.upcomingOnly) {
    queryBuilder = queryBuilder.gte("event_date", new Date(nowMs).toISOString());
  }

  const cleanedQuery = options.query ? sanitizePostgrestSearch(options.query) : "";
  if (cleanedQuery) {
    queryBuilder = queryBuilder.or(
      `name.ilike.%${cleanedQuery}%,venue.ilike.%${cleanedQuery}%`
    );
  }

  const { data, error } = await queryBuilder;

  if (error) {
    return {
      events: [],
      error: error.message,
      configured: true,
      nowMs,
    };
  }

  const rawEvents = (data ?? []) as Array<
    Omit<EventSummary, "event_claimed" | "event_remaining">
  >;

  if (rawEvents.length === 0) {
    return { events: [], error: null, configured: true, nowMs };
  }

  const eventIds = rawEvents.map((e) => e.id);
  const { data: availabilityRows, error: availError } = await supabase.rpc(
    "get_ticket_availability",
    { p_event_ids: eventIds }
  );

  if (availError) {
    console.error("Availability lookup failed:", availError.message);
    return {
      events: rawEvents.map((e) => ({
        ...e,
        event_claimed: 0,
        event_remaining: e.capacity,
      })),
      error: "Unable to load ticket availability right now. Please try again shortly.",
      configured: true,
      nowMs,
    };
  }

  const eventAvailability = new Map<
    string,
    { event_claimed: number; event_remaining: number }
  >();
  for (const row of (availabilityRows ?? []) as TicketAvailabilityRow[]) {
    eventAvailability.set(row.event_id, {
      event_claimed: row.event_claimed,
      event_remaining: row.event_remaining,
    });
  }

  const events: EventSummary[] = rawEvents.map((e) => {
    const counts = eventAvailability.get(e.id);
    return {
      ...e,
      event_claimed: counts?.event_claimed ?? 0,
      event_remaining: counts?.event_remaining ?? e.capacity,
    };
  });

  return {
    events,
    error: null,
    configured: true,
    nowMs,
  };
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getEventById(id: string): Promise<{
  event: EventRecord | null;
  error: string | null;
  configured: boolean;
  nowMs: number;
}> {
  await io();
  const nowMs = Date.now();

  if (!isSupabaseConfigured()) {
    return { event: null, error: null, configured: false, nowMs };
  }

  if (!UUID_PATTERN.test(id)) {
    return { event: null, error: null, configured: true, nowMs };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(
      "id, created_by, name, description, event_date, venue, capacity, cancelled_at, created_at, updated_at, ticket_types ( id, event_id, name, price_pesewas, quantity_limit, sort_order, created_at )"
    )
    .eq("id", id)
    .order("sort_order", { referencedTable: "ticket_types", ascending: true })
    .maybeSingle();

  if (error) {
    return { event: null, error: error.message, configured: true, nowMs };
  }

  if (!data) {
    return { event: null, error: null, configured: true, nowMs };
  }

  const rawEvent = data as Omit<
    EventRecord,
    "ticket_types" | "event_claimed" | "event_remaining"
  > & { ticket_types: TicketTypeRecord[] };

  const { data: availabilityRows, error: availError } = await supabase.rpc(
    "get_ticket_availability",
    { p_event_ids: [rawEvent.id] }
  );

  if (availError) {
    console.error("Event availability lookup failed:", availError.message);
    return {
      event: null,
      error: "Unable to load ticket availability right now. Please try again shortly.",
      configured: true,
      nowMs,
    };
  }

  const rows = (availabilityRows ?? []) as TicketAvailabilityRow[];
  const byTierId = new Map<string, TicketAvailabilityRow>();
  let eventClaimed = 0;
  let eventRemaining = rawEvent.capacity;

  for (const row of rows) {
    byTierId.set(row.ticket_type_id, row);
    eventClaimed = row.event_claimed;
    eventRemaining = row.event_remaining;
  }

  const ticketTypesWithAvailability: TicketTypeWithAvailability[] =
    rawEvent.ticket_types.map((tier) => {
      const counts = byTierId.get(tier.id);
      return {
        ...tier,
        tier_claimed: counts?.tier_claimed ?? 0,
        tier_remaining: counts?.tier_remaining ?? tier.quantity_limit,
      };
    });

  return {
    event: {
      ...rawEvent,
      ticket_types: ticketTypesWithAvailability,
      event_claimed: eventClaimed,
      event_remaining: eventRemaining,
    },
    error: null,
    configured: true,
    nowMs,
  };
}
