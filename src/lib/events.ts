import { io } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { EventRecord, EventSummary } from "@/lib/types";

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
      "id, name, description, event_date, venue, capacity, ticket_types ( id, name, price_pesewas, sort_order )"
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

  return {
    events: (data ?? []) as EventSummary[],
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
      "id, created_by, name, description, event_date, venue, capacity, created_at, updated_at, ticket_types ( id, event_id, name, price_pesewas, sort_order, created_at )"
    )
    .eq("id", id)
    .order("sort_order", { referencedTable: "ticket_types", ascending: true })
    .maybeSingle();

  if (error) {
    return { event: null, error: error.message, configured: true, nowMs };
  }

  return {
    event: (data as EventRecord | null) ?? null,
    error: null,
    configured: true,
    nowMs,
  };
}
